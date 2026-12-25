import type { ReactNode } from "react"
import { Save } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import { cn } from "@aov/ui/lib/utils"
import type { Workspace } from "./parts"

const WIDTHS = { narrow: "sm:max-w-xl", wide: "sm:max-w-2xl", table: "sm:max-w-6xl" }

/**
 * How everything a person presses in the workspace opens: over the page at its side, on a phone over the whole
 * screen, so the list it was picked from stays where it was. The head names it, the foot keeps its actions in sight.
 */
export function SideSheet({
  title,
  about,
  meta,
  width = "narrow",
  footer,
  onClose,
  children,
}: {
  title: ReactNode
  /** What the sheet holds, for those who cannot see it. */
  about: string
  meta?: ReactNode
  width?: keyof typeof WIDTHS
  footer?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      {/* Focus goes to the sheet itself: the first link in it would show its hint over the content. */}
      <SheetContent
        className={cn("w-full gap-0 p-0 outline-none", WIDTHS[width])}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement | null)?.focus()
        }}
      >
        <SheetHeader className="shrink-0 gap-1 border-b px-5 py-4 pr-14">
          <SheetTitle className="type-section-title">{title}</SheetTitle>
          {meta && <div className="type-meta">{meta}</div>}
          <SheetDescription className="sr-only">{about}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && (
          <div className="shrink-0 border-t bg-background px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

/** One part of a sheet: its name, what it holds, and a line before the next part. */
export function SheetSection({
  title,
  meta,
  about,
  action,
  children,
}: {
  title: string
  meta?: ReactNode
  /** One line under the title on what the section is for. */
  about?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-label={title} className="border-b last:border-b-0">
      <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-3 pb-1">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h3 className="text-sm font-semibold">{title}</h3>
          {meta && <span className="type-meta">{meta}</span>}
        </span>
        {action}
      </header>
      {about && <p className="type-meta px-5 pb-2">{about}</p>}
      {children}
    </section>
  )
}

/** The foot of a sheet that edits the draft: what it changed is saved here, or with the rest of the draft later. */
export function DraftFooter({ ws, onClose, children }: { ws: Workspace; onClose: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}
      <span className="ml-auto flex gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Đóng
        </Button>
        {ws.access.canWrite && (
          <Button type="button" disabled={!ws.dirty || ws.busy} onClick={() => ws.run("save")}>
            <Save aria-hidden /> Lưu bản nháp
          </Button>
        )}
      </span>
    </div>
  )
}
