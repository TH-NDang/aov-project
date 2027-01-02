import type { ReactNode } from "react"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import "./collection-sheet.css"

/**
 * A panel over the page, a sheet from the bottom on a phone: its name stays on top while it scrolls. A sheet closes by a
 * drag down or a tap above it, so only the panel of a computer shows a button for it.
 */
export function CollectionSheet({
  open,
  onClose,
  title,
  tools,
  wide = false,
  children,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  /** What changes how the content is shown, kept in reach beside the name. */
  tools?: ReactNode
  /** As wide as a video needs. */
  wide?: boolean
  children: ReactNode
}) {
  const { text } = useStreamLocale()
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="cl-sheet"
        data-wide={wide || undefined}
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          // A field that asks for the reader has it already; else the panel itself, so no button looks pressed.
          const panel = event.currentTarget as HTMLElement
          event.preventDefault()
          if (!panel.contains(document.activeElement)) panel.focus()
        }}
      >
        <div className="cl-sheet-head">
          <DialogTitle className="cl-sheet-title">{title}</DialogTitle>
          {tools}
          <DialogClose asChild>
            <button type="button" className="hub-icon-button cl-sheet-close" aria-label={text("Đóng", "Close")}>
              <StreamIcon name="close" size={18} />
            </button>
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  )
}
