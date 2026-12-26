import type { ReactNode } from "react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import "./panel.css"

type PanelProps = {
  title: string
  /** What has to be known before going on; most panels say it all in their title. */
  note?: string
  open: boolean
  onClose: () => void
  /** The way on, kept in reach at the end. */
  foot?: ReactNode
  children: ReactNode
}

/** A question or a set of choices over the page: in the middle of a wide screen, from below on a phone. */
export function Panel({ title, note, open, onClose, foot, children }: PanelProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto bg-popover"
        {...(note ? {} : { "aria-describedby": undefined })}
        onOpenAutoFocus={(event) => {
          // The first control is not chosen for the reader; one that asks to be written in already is.
          event.preventDefault()
          const panel = event.currentTarget as HTMLElement | null
          if (!panel?.contains(document.activeElement)) panel?.focus()
        }}
      >
        <div className="grid gap-6">
          <DialogTitle className="type-section-title truncate pr-6">{title}</DialogTitle>
          {note && <DialogDescription className="-mt-3">{note}</DialogDescription>}
          {children}
          {foot && (
            <div className="dub-panel-foot" data-sheet-foot>
              {foot}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
