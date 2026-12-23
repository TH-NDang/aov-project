import { useEffect, useState } from "react"
import { AlertTriangle, ChevronRight } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { Kbd } from "@aov/ui/components/kbd"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { useFormKeys } from "@/hooks/use-form-keys"

/** What stands in the way of publishing. `PATCH` is put right beside the button, every other key names a part to open. */
interface Blocker {
  key: string
  message: string
}

/**
 * Publishes at once when nothing stands in the way. When something does, or the server refused, the reason and the way
 * to fix it open right beside the button rather than a step away.
 */
export function PublishButton<B extends Blocker>({
  busy,
  publishing,
  blockers,
  onFix,
  patch,
  onReloadPatch,
  reloadingPatch = false,
  failure,
  onDismissFailure,
  onPublish,
}: {
  busy: boolean
  publishing: boolean
  blockers: readonly B[]
  /** Opens the part a blocker is about; the draft's patch is reached through its own link. */
  onFix: (blocker: B) => void
  /** The draft's patch when that patch has to be published first. */
  patch?: { to: string; code: string; canPublish: boolean }
  /** Set while the state of the draft's patch is unknown. */
  onReloadPatch?: () => void
  reloadingPatch?: boolean
  failure: string
  onDismissFailure: () => void
  onPublish: () => void
}) {
  const [open, setOpen] = useState(false)
  const blocked = blockers.length > 0
  useEffect(() => {
    if (!blocked) setOpen(false)
  }, [blocked])
  const publish = () => {
    if (busy) return
    if (blocked) return setOpen(true)
    onDismissFailure()
    onPublish()
  }
  useFormKeys({ submit: publish })
  return (
    <Popover
      open={open || !!failure}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) onDismissFailure()
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={blocked ? "outline" : "default"}
          disabled={busy}
          aria-label={blocked ? `Xuất bản, còn thiếu ${blockers.length} mục` : undefined}
          onClick={(event) => {
            if (blocked) return
            // With nothing to show, this click publishes instead of opening the popover.
            event.preventDefault()
            publish()
          }}
        >
          {blocked && <AlertTriangle className="text-(--aov-warning)" />}
          {publishing ? "Đang xuất bản…" : "Xuất bản"}
          {!blocked && <Kbd className="hidden @min-[52rem]/draft-bar:inline-flex">Ctrl Enter</Kbd>}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={12}
        aria-label="Điều kiện xuất bản"
        className="w-80 max-w-[calc(100vw-1.5rem)] space-y-3"
      >
        <p className="type-section-title">{failure ? "Chưa xuất bản được" : "Còn thiếu"}</p>
        {failure && (
          <p role="alert" className="type-body text-destructive">
            {failure}
          </p>
        )}
        {blocked && (
          <ul className="grid gap-1">
            {blockers.map((blocker) => (
              <li key={blocker.message}>
                {blocker.key === "PATCH" ? (
                  <p className="type-body py-1.5">{blocker.message}</p>
                ) : (
                  <button
                    type="button"
                    className="type-body -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => {
                      setOpen(false)
                      onFix(blocker)
                    }}
                  >
                    <span className="min-w-0 flex-1">{blocker.message}</span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {patch && (
          <div className="space-y-1">
            <Button asChild variant="outline" size="sm">
              <Link to={patch.to}>Mở patch {patch.code}</Link>
            </Button>
            {!patch.canPublish && <p className="type-meta">Người có quyền xuất bản patch có thể thực hiện bước này.</p>}
          </div>
        )}
        {onReloadPatch && (
          <Button type="button" variant="outline" size="sm" disabled={reloadingPatch} onClick={onReloadPatch}>
            Tải lại trạng thái patch
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
