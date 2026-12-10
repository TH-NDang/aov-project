import { useEffect, useRef, useState, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { LoaderCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { backendRequest } from "@/app/auth/session"
import { languageOptions } from "./profile-preference-picker"
import { uploadAvatar } from "./avatar-upload"
import { ProfileCover, ProfileIdentity } from "./profile-identity"
import { initialProfileDraft, readBrowserPreferences } from "./profile-preferences"
import { currencyChoice } from "@aov/ui/lib/currency"
import { currentTimeZone } from "@aov/ui/lib/time-zone"
import { profileError, saveProfile, userKeys, type UserProfile } from "./user-api"
import { z } from "zod"
import { useSession } from "@/app/auth/auth-gate"
import { useLocalDraft } from "@/app/drafts/use-local-draft"
import { DraftStatus } from "@/app/drafts/draft-status"
import { mediaKeys } from "@/features/media/api/media-cache"

const profileDraftSchema = z.object({
  displayName: z.string(),
  biography: z.string(),
  locale: z.string(),
  timeZone: z.string(),
  // Drafts kept in this browser before this field existed still open.
  currency: z.string().nullable().default(null),
  avatarAssetId: z.string().nullable(),
})
const profileFields = (profile: UserProfile) => ({
  displayName: profile.displayName,
  biography: profile.biography,
  locale: profile.locale,
  timeZone: profile.timeZone,
  currency: profile.currency ?? null,
  avatarAssetId: profile.avatarAssetId,
})

export function ProfileForm({
  profile,
  admin = false,
  readOnly = false,
  aside,
  onSaved,
  onReload,
}: {
  profile: UserProfile
  admin?: boolean
  readOnly?: boolean
  /** Shown beside the profile, outside its form: the account page's settings. */
  aside?: ReactNode
  onSaved?: () => void
  onReload: () => void
}) {
  const cache = useQueryClient()
  const [server, setServer] = useState(profile)
  useEffect(() => setServer(profile), [profile])
  const localDraft = useLocalDraft({
    form: admin ? `profile:${profile.id}` : "profile:me",
    initialValue: profileFields(
      initialProfileDraft(server, admin, {
        ...readBrowserPreferences(),
        timeZone: currentTimeZone(),
        currency: currencyChoice(),
      }),
    ),
    schema: profileDraftSchema,
    baseVersion: server.version,
    enabled: !readOnly,
  })
  const draft = localDraft.value
  const [avatarPreview, setAvatarPreview] = useState<{ assetId: string; url: string } | null>(null)
  const canReadMedia = useSession().actor?.capabilities.includes("catalog:read")
  const avatar = useQuery({
    queryKey: mediaKeys.assetView(draft.avatarAssetId, "avatar"),
    enabled: !!draft.avatarAssetId && draft.avatarAssetId !== server.avatarAssetId && canReadMedia,
    queryFn: async () => {
      const asset = await backendRequest<{
        currentVersionId: string | null
        versions: { id: string; url: string | null }[]
      }>(`/admin/media/assets/${draft.avatarAssetId}`)
      return asset.versions.find((version) => version.id === asset.currentVersionId)?.url ?? null
    },
    staleTime: 300000,
  })
  const avatarUrl =
    draft.avatarAssetId === server.avatarAssetId
      ? server.avatarUrl
      : (avatar.data ?? (avatarPreview?.assetId === draft.avatarAssetId ? avatarPreview.url : null))
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState("")
  const [error, setError] = useState("")
  const upload = useRef<AbortController | null>(null)
  useEffect(() => {
    if (upload.current?.signal.aborted) setUploading("")
    return () => upload.current?.abort()
  }, [])
  const locked = readOnly || busy || !!uploading || !localDraft.ready || localDraft.invalid || localDraft.conflict
  const change = (field: "displayName" | "biography" | "locale" | "timeZone", value: string) =>
    localDraft.update({ ...draft, [field]: value })

  async function choose(file?: File) {
    if (!file) return
    upload.current?.abort()
    const controller = new AbortController()
    upload.current = controller
    setError("")
    try {
      const result = await uploadAvatar(file, backendRequest, controller.signal, setUploading)
      if (!controller.signal.aborted) {
        localDraft.update({ ...draft, avatarAssetId: result.assetId })
        setAvatarPreview({ assetId: result.assetId, url: result.avatarUrl })
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(profileError(cause))
    } finally {
      if (!controller.signal.aborted) setUploading("")
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (locked) return
    setBusy(true)
    setError("")
    try {
      const saved = await saveProfile(admin ? profile.id : null, {
        displayName: draft.displayName,
        biography: draft.biography,
        locale: draft.locale,
        timeZone: draft.timeZone,
        currency: draft.currency,
        avatarAssetId: draft.avatarAssetId,
        expectedVersion: server.version,
      })
      setServer(saved)
      localDraft.rebase(profileFields(saved), profileFields(saved), saved.version)
      await cache.invalidateQueries({ queryKey: userKeys.all })
      toast.success("Đã lưu hồ sơ.")
      onSaved?.()
    } catch (cause) {
      setError(profileError(cause))
    } finally {
      setBusy(false)
    }
  }

  const identity = (
    <ProfileIdentity
      avatarUrl={avatarUrl}
      displayName={draft.displayName}
      hasAvatar={!!draft.avatarAssetId}
      readOnly={readOnly}
      locked={locked}
      onChooseAvatar={(file) => void choose(file)}
      onRemoveAvatar={() => localDraft.update({ ...draft, avatarAssetId: null })}
      onRename={(value) => change("displayName", value)}
    />
  )
  const body = (
    <>
      {uploading && (
        <div role="status" className="flex flex-wrap items-center gap-2 text-sm">
          <LoaderCircle className="size-4 animate-spin" />
          {uploading}
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              upload.current?.abort()
              setUploading("")
              setError("Đã hủy tải ảnh.")
            }}
          >
            Hủy
          </Button>
        </div>
      )}
      {!uploading && draft.avatarAssetId !== server.avatarAssetId && (
        <p className="text-xs text-muted-foreground">Ảnh đại diện có thay đổi chưa lưu.</p>
      )}
      {!readOnly && <DraftStatus draft={localDraft} disabled={busy || !!uploading} />}
      <label className="block space-y-2">
        <span className="text-sm font-medium">Giới thiệu</span>
        <textarea
          aria-label="Giới thiệu"
          placeholder="Một vài điều về bạn…"
          maxLength={1000}
          rows={3}
          disabled={locked}
          value={draft.biography}
          onChange={(event) => change("biography", event.target.value)}
          className="block w-full resize-y rounded-lg border bg-background px-3 py-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        />
        <span className="block text-right text-xs text-muted-foreground">{draft.biography.length}/1000</span>
      </label>
      {!aside && (
        <div className="min-w-0 border-t pt-6">
          <p className="type-label">Ngôn ngữ và khu vực</p>
          <p className="type-body">
            {languageOptions.find((option) => option.value === draft.locale)?.label ?? draft.locale}
          </p>
        </div>
      )}
      {error && (
        <div role="alert" className="space-y-2 rounded-md border border-destructive/40 p-3 text-sm text-destructive">
          <p>{error}</p>
          <Button
            type="button"
            variant="outline"
            disabled={busy || !!uploading}
            onClick={() => {
              void localDraft.flush()
              onReload()
            }}
          >
            Tải hồ sơ mới để đối chiếu, giữ nháp
          </Button>
        </div>
      )}
      {!readOnly && (
        <div className="flex justify-end border-t pt-5">
          <Button type="submit" className="w-full sm:w-auto" disabled={locked || !draft.displayName.trim()}>
            {busy && <LoaderCircle className="animate-spin" />}Lưu thay đổi
          </Button>
        </div>
      )}
    </>
  )

  // The account page sets its settings beside the profile: they are kept as soon as they are picked, so they stay out
  // of this form and its save button. On a phone they follow the profile; from lg they float over the cover's edge.
  if (aside)
    return (
      <div className="w-full pb-8">
        <ProfileCover className="h-28 sm:h-40 lg:h-44" />
        <div className="relative mx-auto grid w-full max-w-5xl gap-x-8 gap-y-6 px-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:items-start">
          {identity}
          <form onSubmit={save} className="min-w-0 space-y-6">
            {body}
          </form>
          <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:-mt-14">{aside}</div>
        </div>
      </div>
    )
  return (
    <form onSubmit={save} className="overflow-hidden admin-section">
      <ProfileCover />
      <div className="relative space-y-7 px-5 pb-6 sm:px-8 sm:pb-8">
        {identity}
        {body}
      </div>
    </form>
  )
}
