import { useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { ImageUp, LoaderCircle } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Kbd } from "@aov/ui/components/kbd"
import { LocalTime } from "@aov/ui/components/local-time"
import { Textarea } from "@aov/ui/components/textarea"
import { timeZoneLabel } from "@aov/ui/lib/time-zone"
import { useSession } from "@/app/auth/auth-gate"
import { DraftStatus } from "@/app/drafts/draft-status"
import { CopyButton } from "@/components/copy-button"
import { DraftBar } from "@/components/draft-bar"
import { EntryPage } from "@/components/entry-page"
import { Fact } from "@/components/fact-fields"
import { languageName } from "@/components/language-sheet"
import { ErrorState, LoadingState } from "@/components/query-state"
import { UserAvatar } from "@/features/users/user-avatar"
import { useProfileDraft } from "@/features/users/use-profile-draft"
import { getProfile, profileError, userKeys, type UserProfile } from "@/features/users/user-api"
import { useFormKeys } from "@/hooks/use-form-keys"
import { UPLOAD_IMAGE_TYPES } from "@/lib/image-types"
import "./user-entry.css"

/** One account's profile, changed where it stands. */
export function UserEntry({ userId, onBack }: { userId: string; onBack: () => void }) {
  const { actor } = useSession()
  const query = useQuery({
    queryKey: userKeys.detail(actor?.issuer, actor?.subject, userId),
    queryFn: ({ signal }) => getProfile(userId, signal),
    retry: false,
  })
  if (query.data)
    return (
      <Profile
        profile={query.data}
        canWrite={!!actor?.capabilities.includes("user:write")}
        onReload={() => void query.refetch()}
        onBack={onBack}
      />
    )
  return (
    <EntryPage name="Người dùng" onBack={onBack}>
      {query.isError ? (
        <ErrorState message={profileError(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <LoadingState />
      )}
    </EntryPage>
  )
}

function Profile({
  profile,
  canWrite,
  onReload,
  onBack,
}: {
  profile: UserProfile
  canWrite: boolean
  onReload: () => void
  onBack: () => void
}) {
  const form = useProfileDraft(profile, { admin: true, enabled: canWrite })
  const { local, draft, locked, saving, uploading, error } = form
  const ready = local.dirty && !locked && !!draft.displayName.trim()
  const picture = useRef<HTMLInputElement>(null)
  useFormKeys({ submit: () => ready && void form.save() })

  return (
    <EntryPage
      name={profile.displayName}
      onBack={onBack}
      bar={
        (local.dirty || saving) && (
          <DraftBar
            label="Thay đổi chưa lưu"
            state="Chưa lưu"
            unsaved
            drop={{ label: "Bỏ", onClick: () => void local.discard() }}
            disabled={saving || !!uploading}
          >
            <Button disabled={!ready} onClick={() => void form.save()}>
              {saving ? "Đang lưu…" : "Lưu"} <Kbd className="hidden @min-[52rem]/draft-bar:inline-flex">Ctrl Enter</Kbd>
            </Button>
          </DraftBar>
        )
      }
    >
      <div className="use-profile">
        <div className="use-picture">
          <UserAvatar name={profile.displayName} url={form.avatarUrl} className="size-20" />
          {uploading ? (
            <p role="status" className="type-body use-uploading">
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              {uploading}
              <Button type="button" variant="ghost" size="sm" onClick={form.cancelUpload}>
                Hủy
              </Button>
            </p>
          ) : (
            canWrite && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={locked}
                  onClick={() => picture.current?.click()}
                >
                  <ImageUp aria-hidden /> Đổi ảnh
                </Button>
                <input
                  ref={picture}
                  hidden
                  type="file"
                  aria-label="Tải ảnh đại diện"
                  accept={UPLOAD_IMAGE_TYPES.join()}
                  onChange={(event) => {
                    void form.chooseAvatar(event.target.files?.[0])
                    event.target.value = ""
                  }}
                />
                {draft.avatarAssetId && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={locked}
                    onClick={() => form.change({ avatarAssetId: null })}
                  >
                    Gỡ ảnh
                  </Button>
                )}
              </div>
            )
          )}
        </div>
        {error && <ErrorState message={error} onRetry={onReload} />}
        {(local.conflict || local.error) && <DraftStatus draft={local} disabled={saving || !!uploading} />}
        {canWrite && (
          <>
            <label className="grid gap-1.5">
              <span className="type-label">Tên hiển thị</span>
              <Input
                maxLength={80}
                disabled={locked}
                value={draft.displayName}
                onChange={(event) => form.change({ displayName: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="type-label">Giới thiệu</span>
              <Textarea
                maxLength={1000}
                rows={4}
                disabled={locked}
                placeholder="Chưa viết giới thiệu"
                value={draft.biography}
                onChange={(event) => form.change({ biography: event.target.value })}
              />
            </label>
          </>
        )}
        <dl className="fct-list">
          {!canWrite && profile.biography.trim() && (
            <Fact label="Giới thiệu">
              <span className="whitespace-pre-line">{profile.biography}</span>
            </Fact>
          )}
          <Fact label="Ngôn ngữ">{languageName(profile.locale)}</Fact>
          <Fact label="Múi giờ">{timeZoneLabel(profile.timeZone)}</Fact>
          <Fact label="Tạo hồ sơ">
            <LocalTime value={profile.createdAt} fallback="Chưa rõ" />
          </Fact>
          <Fact label="Sửa gần nhất">
            <LocalTime value={profile.updatedAt} fallback="Chưa rõ" />
          </Fact>
          <Fact label="Mã hồ sơ">
            <span className="type-meta">{profile.id}</span>
            <CopyButton value={profile.id ?? ""} label="Chép mã hồ sơ" />
          </Fact>
        </dl>
      </div>
    </EntryPage>
  )
}
