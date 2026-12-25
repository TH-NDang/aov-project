import type { ReactNode } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@aov/ui/components/sheet"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import "./picker-surface.css"

/** Where a list to choose from opens: under its button, or from the bottom of a phone where a thumb reaches it. */
export function PickerSurface({
  title,
  trigger,
  open,
  onOpenChange,
  children,
}: {
  title: string
  trigger: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  if (usePageLayout() === "compact")
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent side="bottom" className="pks-sheet h-dvh gap-0">
          <SheetTitle className="sr-only">{title}</SheetTitle>
          {children}
        </SheetContent>
      </Sheet>
    )
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="start" aria-label={title} className="w-[27rem] max-w-[calc(100vw-2rem)] p-0">
        {children}
      </PopoverContent>
    </Popover>
  )
}
