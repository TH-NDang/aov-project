import { useState } from "react"
import { Camera, Check, Pencil, UserRound } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"

/** The night band at the top of a profile, which the avatar overlaps. */
export function ProfileCover({ className = "h-32 sm:h-44" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden bg-gradient-to-br from-(--aov-stream-night) via-(--aov-stream-indigo) to-(--aov-stream-dusk) ${className}`}
    >
      <div className="absolute -right-12 -top-24 size-80 rounded-full border border-white/10 bg-(--aov-stream-feather-light)/10" />
      <div className="absolute right-20 top-8 size-64 rotate-45 rounded-3xl border border-white/10" />
      <div className="absolute -bottom-32 left-1/4 size-60 rounded-full bg-(--aov-stream-feather)/10 blur-3xl" />
    </div>
  )
}

/** The avatar and the display name, each with a pencil that edits it into the profile's draft. */
export function ProfileIdentity({
  avatarUrl,
  displayName,
  hasAvatar,
  readOnly,
  locked,
  onChooseAvatar,
  onRemoveAvatar,
  onRename,
}: {
  avatarUrl: string | null
  displayName: string
  hasAvatar: boolean
  readOnly: boolean
  locked: boolean
  onChooseAvatar: (file?: File) => void
  onRemoveAvatar: () => void
  onRename: (value: string) => void
}) {
  const [editingName, setEditingName] = useState(false)
  return (
    <div className="-mt-12 flex flex-wrap items-end gap-x-5 gap-y-4 sm:-mt-14">
      <div className="relative shrink-0">
        <div className="relative flex size-24 items-center justify-center overflow-hidden rounded-full border-4 border-card bg-muted shadow-sm sm:size-28">
          <UserRound className="size-10 text-muted-foreground" />
          {avatarUrl && (
            <img
              key={avatarUrl}
              src={avatarUrl}
              alt="Ảnh đại diện"
              referrerPolicy="no-referrer"
              className="absolute inset-0 size-full object-cover"
              onError={(event) => {
                event.currentTarget.hidden = true
              }}
            />
          )}
        </div>
        {!readOnly && (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                size="icon"
                variant="outline"
                disabled={locked}
                aria-label="Chỉnh sửa ảnh đại diện"
                className="absolute bottom-0 right-0 size-8 rounded-full border-2 border-card bg-background shadow-sm"
              >
                <Pencil className="size-3.5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 max-w-[calc(100vw-2rem)] space-y-3">
              <p className="text-sm font-medium">Ảnh đại diện</p>
              <p className="text-xs text-muted-foreground">PNG, JPEG, WebP · tối đa 25 MB. Nên chọn ảnh vuông.</p>
              <label
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-ring ${locked ? "pointer-events-none opacity-50" : "hover:bg-accent"}`}
              >
                <Camera className="size-4" />
                Chọn ảnh mới
                <input
                  aria-label="Tải ảnh đại diện"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={locked}
                  className="sr-only"
                  onChange={(event) => {
                    onChooseAvatar(event.target.files?.[0])
                    event.target.value = ""
                  }}
                />
              </label>
              {hasAvatar && (
                <Button type="button" variant="ghost" disabled={locked} className="w-full" onClick={onRemoveAvatar}>
                  Gỡ ảnh đại diện
                </Button>
              )}
              <p className="text-xs text-muted-foreground">Bấm Lưu thay đổi để áp dụng ảnh mới.</p>
            </PopoverContent>
          </Popover>
        )}
      </div>
      <div className="min-w-0 basis-48 flex-1 pb-1 pt-2">
        {editingName && !readOnly ? (
          <div className="flex items-center gap-2">
            <Input
              aria-label="Tên hiển thị"
              autoFocus
              required
              maxLength={80}
              value={displayName}
              disabled={locked}
              onChange={(event) => onRename(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault()
                  setEditingName(false)
                }
              }}
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={locked}
              aria-label="Xong chỉnh sửa tên"
              onClick={() => setEditingName(false)}
            >
              <Check />
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight">
              {displayName || "Tên của bạn"}
            </h1>
            {!readOnly && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={locked}
                className="size-8 shrink-0 text-muted-foreground"
                aria-label="Chỉnh sửa tên hiển thị"
                onClick={() => setEditingName(true)}
              >
                <Pencil className="size-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
