import { useEffect, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { z } from "zod"
import { currencyChoice } from "@aov/ui/lib/currency"
import { currentTimeZone } from "@aov/ui/lib/time-zone"
import { useSession } from "@/app/auth/auth-gate"
import { backendRequest } from "@/app/auth/session"
import { useLocalDraft } from "@/app/drafts/use-local-draft"
import { mediaKeys } from "@/features/media/api/media-cache"
import { uploadAvatar } from "./avatar-upload"
import { initialProfileDraft, readBrowserPreferences } from "./profile-preferences"
import { profileError, saveProfile, userKeys, type UserProfile } from "./user-api"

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

/**
 * What is typed into a profile, kept on this device until it is saved: the reader's own one, or with `admin` that of
 * somebody else.
 */
export function useProfileDraft(profile: UserProfile, { admin = false, enabled = true } = {}) {
  const cache = useQueryClient()
  const [server, setServer] = useState(profile)
  const [error, setError] = useState("")
  useEffect(() => {
    setServer(profile)
    setError("")
  }, [profile])
  const local = useLocalDraft({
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
    enabled,
  })
  const draft = local.value
  const [picture, setPicture] = useState<{ assetId: string; url: string } | null>(null)
  const canReadMedia = useSession().actor?.capabilities.includes("catalog:read")
  const changedPicture = draft.avatarAssetId !== server.avatarAssetId
  // A draft of an earlier visit names a picture this page never uploaded, so its address is asked for.
  const stored = useQuery({
    queryKey: mediaKeys.assetView(draft.avatarAssetId, "avatar"),
    enabled: !!draft.avatarAssetId && changedPicture && canReadMedia,
    queryFn: async () => {
      const asset = await backendRequest<{
        currentVersionId: string | null
        versions: { id: string; url: string | null }[]
      }>(`/admin/media/assets/${draft.avatarAssetId}`)
      return asset.versions.find((version) => version.id === asset.currentVersionId)?.url ?? null
    },
    staleTime: 300000,
  })
  const avatarUrl = changedPicture
    ? (stored.data ?? (picture?.assetId === draft.avatarAssetId ? picture.url : null))
    : server.avatarUrl
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState("")
  const upload = useRef<AbortController | null>(null)
  useEffect(() => {
    if (upload.current?.signal.aborted) setUploading("")
    return () => upload.current?.abort()
  }, [])
  const locked = !enabled || saving || !!uploading || !local.ready || local.invalid || local.conflict

  async function chooseAvatar(file?: File) {
    if (!file) return
    upload.current?.abort()
    const controller = new AbortController()
    upload.current = controller
    setError("")
    try {
      const result = await uploadAvatar(file, backendRequest, controller.signal, setUploading)
      if (!controller.signal.aborted) {
        local.update({ ...draft, avatarAssetId: result.assetId })
        setPicture({ assetId: result.assetId, url: result.avatarUrl })
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(profileError(cause))
    } finally {
      if (!controller.signal.aborted) setUploading("")
    }
  }

  async function save() {
    if (locked || !draft.displayName.trim()) return
    setSaving(true)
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
      local.rebase(profileFields(saved), profileFields(saved), saved.version)
      await cache.invalidateQueries({ queryKey: userKeys.all })
      toast.success("Đã lưu hồ sơ.")
    } catch (cause) {
      setError(profileError(cause))
    } finally {
      setSaving(false)
    }
  }

  return {
    local,
    draft,
    avatarUrl,
    changedPicture,
    saving,
    uploading,
    error,
    locked,
    change: (patch: Partial<Pick<typeof draft, "displayName" | "biography" | "avatarAssetId">>) =>
      local.update({ ...draft, ...patch }),
    chooseAvatar,
    cancelUpload: () => {
      upload.current?.abort()
      setUploading("")
      setError("Đã hủy tải ảnh.")
    },
    save,
  }
}
