import type { ReactNode } from "react"
import { LoaderCircle } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Textarea } from "@aov/ui/components/textarea"
import { DraftStatus } from "@/app/drafts/draft-status"
import { ProfileCover, ProfileIdentity } from "./profile-identity"
import { useProfileDraft } from "./use-profile-draft"
import type { UserProfile } from "./user-api"

/**
 * The reader's own profile, saved with a button. Its settings stand beside it, outside the form: they are kept as soon
 * as they are picked. On a phone they follow the profile; from lg they float over the cover's edge.
 */
export function ProfileForm({
  profile,
  aside,
  onReload,
}: {
  profile: UserProfile
  aside: ReactNode
  onReload: () => void
}) {
  const form = useProfileDraft(profile)
  const { draft, locked, saving, uploading, error } = form
  return (
    <div className="w-full pb-8">
      <ProfileCover className="h-28 sm:h-40 lg:h-44" />
      <div className="relative mx-auto grid w-full max-w-5xl gap-x-8 gap-y-6 px-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:items-start">
        <ProfileIdentity
          avatarUrl={form.avatarUrl}
          displayName={draft.displayName}
          hasAvatar={!!draft.avatarAssetId}
          locked={locked}
          onChooseAvatar={(file) => void form.chooseAvatar(file)}
          onRemoveAvatar={() => form.change({ avatarAssetId: null })}
          onRename={(displayName) => form.change({ displayName })}
        />
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void form.save()
          }}
          className="min-w-0 space-y-6"
        >
          {uploading && (
            <div role="status" className="flex flex-wrap items-center gap-2 text-sm">
              <LoaderCircle className="size-4 animate-spin" />
              {uploading}
              <Button type="button" variant="ghost" onClick={form.cancelUpload}>
                Hủy
              </Button>
            </div>
          )}
          {!uploading && form.changedPicture && (
            <p className="text-xs text-muted-foreground">Ảnh đại diện có thay đổi chưa lưu.</p>
          )}
          <DraftStatus draft={form.local} disabled={saving || !!uploading} />
          <label className="block space-y-2">
            <span className="text-sm font-medium">Giới thiệu</span>
            <Textarea
              aria-label="Giới thiệu"
              placeholder="Một vài điều về bạn…"
              maxLength={1000}
              rows={3}
              disabled={locked}
              value={draft.biography}
              onChange={(event) => form.change({ biography: event.target.value })}
            />
            <span className="block text-right text-xs text-muted-foreground">{draft.biography.length}/1000</span>
          </label>
          {error && (
            <div
              role="alert"
              className="space-y-2 rounded-md border border-destructive/40 p-3 text-sm text-destructive"
            >
              <p>{error}</p>
              <Button
                type="button"
                variant="outline"
                disabled={saving || !!uploading}
                onClick={() => {
                  void form.local.flush()
                  onReload()
                }}
              >
                Tải hồ sơ mới để đối chiếu, giữ nháp
              </Button>
            </div>
          )}
          <div className="flex justify-end border-t pt-5">
            <Button type="submit" className="w-full sm:w-auto" disabled={locked || !draft.displayName.trim()}>
              {saving && <LoaderCircle className="animate-spin" />}Lưu thay đổi
            </Button>
          </div>
        </form>
        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:-mt-14">{aside}</div>
      </div>
    </div>
  )
}
