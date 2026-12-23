import type { ReactNode } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"

/** The part of a patch that is opened now and then, over the page. */
export function ToolSheet({
  title,
  open,
  onClose,
  fitContent,
  children,
}: {
  title: string
  open: boolean
  onClose: () => void
  /** On a phone, only as tall as what it holds: for something short that is known when it opens. */
  fitContent?: boolean
  children: ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        fitContent={fitContent}
        className="w-[min(720px,94vw)] sm:max-w-none"
        // Focus on the sheet itself, so the first date in it does not open its tooltip over the content; a field that
        // asked for the focus keeps it.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          const sheet = event.currentTarget as HTMLElement
          if (!sheet.contains(document.activeElement)) sheet.focus()
        }}
      >
        <SheetHeader className="border-b">
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-6">{children}</div>
      </SheetContent>
    </Sheet>
  )
}
