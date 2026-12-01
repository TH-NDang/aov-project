import { useEffect, useRef, type ReactNode } from "react"
import { Popover, PopoverAnchor, PopoverContent } from "@aov/ui/components/popover"
import { CatalogueSheet } from "./catalogue-sheet"

/**
 * The choices for one place of a loadout, opened from that place: a popover under it, or a sheet over the lower screen
 * where there is no room beside the editor. Only what fits the place is offered, so the whole catalogue is never laid
 * out at once. The anchor opens it itself; a press outside, Escape or the sheet's handle closes it.
 */
export function SlotPicker({
  label,
  hint,
  inline,
  open,
  onClose,
  anchor,
  children,
}: {
  label: string
  /** What the place takes, in a few words beside its name. */
  hint?: string
  /** A sheet instead of a popover. */
  inline: boolean
  open: boolean
  onClose: () => void
  anchor: ReactNode
  children: ReactNode
}) {
  // The focus goes back to the place once its choices close, unless something else was pressed to close them.
  const place = useRef<HTMLElement | null>(null)
  const wrap = useRef<HTMLSpanElement>(null)
  const pressedElsewhere = useRef(false)
  const wasOpen = useRef(open)
  const focusPlace = () =>
    (place.current ?? wrap.current?.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true })
  // The sheet knows no press outside it: whatever closed it, the focus goes back.
  useEffect(() => {
    if (inline && wasOpen.current && !open) focusPlace()
    wasOpen.current = open
  })
  const words = hint && <span className="min-w-0 truncate text-xs text-muted-foreground">{hint}</span>

  if (inline)
    return (
      <>
        <span ref={wrap} className="contents">
          {anchor}
        </span>
        {open && (
          <CatalogueSheet label={label} heading={words} onClose={onClose}>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">{children}</div>
          </CatalogueSheet>
        )}
      </>
    )
  return (
    <Popover open={open} onOpenChange={(next) => !next && onClose()}>
      <PopoverAnchor
        asChild
        ref={(node: HTMLElement | null) => {
          place.current = node
        }}
      >
        {anchor}
      </PopoverAnchor>
      <PopoverContent
        align="start"
        collisionPadding={12}
        aria-label={label}
        className="max-h-[min(30rem,var(--radix-popover-content-available-height))] w-[min(22rem,var(--radix-popover-content-available-width))] space-y-1 overflow-y-auto p-2"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={() => {
          pressedElsewhere.current = true
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (!pressedElsewhere.current) focusPlace()
          pressedElsewhere.current = false
        }}
      >
        <p className="flex min-h-6 items-baseline gap-2 px-1">
          <span className="shrink-0 text-sm font-semibold">{label}</span>
          {words}
        </p>
        {children}
      </PopoverContent>
    </Popover>
  )
}
