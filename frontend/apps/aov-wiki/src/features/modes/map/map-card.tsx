import type { ReactNode, RefObject } from "react"
import { Popover, PopoverAnchor, PopoverArrow, PopoverContent } from "@aov/ui/components/popover"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import "./map-card.css"

/**
 * What the reader chose on the board, floating over it: on a wide screen a card beside the place with its point
 * towards it, on a phone a drawer from below. The map stays in view and in use under both, so the next place can be
 * pressed without closing the first, and nothing on the page moves.
 */
export function MapCard({
  open,
  onClose,
  anchor,
  clear = 22,
  narrow = false,
  stage,
  title,
  labelledBy,
  subject,
  children,
}: {
  open: boolean
  onClose: () => void
  /** The point of the board the card belongs to. */
  anchor: RefObject<HTMLElement | null>
  /** How far beside that point the card stands, in pixels, so it leaves what it speaks of in view. */
  clear?: number
  /** For a card that must leave more of the board in view. */
  narrow?: boolean
  /** The stage, which answers presses itself; the card stays inside the board on it. */
  stage: HTMLElement | null
  /** The drawer's name for screen readers. */
  title: string
  labelledBy?: string
  /** What the text is about; a new one starts at its top. */
  subject: string
  children: ReactNode
}) {
  const compact = usePageLayout() === "compact"
  if (compact)
    return (
      <PublicDrawer open={open} onOpenChange={(next) => !next && onClose()} modal={false} historyEntry={false}>
        <PublicDrawerContent
          className="wiki-map-drawer"
          aria-label={title}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <div className="wiki-map-card-body" key={subject}>
            {children}
          </div>
        </PublicDrawerContent>
      </PublicDrawer>
    )
  return (
    <Popover open={open} onOpenChange={(next) => !next && onClose()}>
      <PopoverAnchor virtualRef={anchor as RefObject<HTMLElement>} />
      <PopoverContent
        className="wiki-map-card"
        data-narrow={narrow || undefined}
        side="right"
        align="center"
        sideOffset={clear}
        collisionBoundary={stage?.querySelector(".wiki-map-stage-board")}
        collisionPadding={12}
        updatePositionStrategy="always"
        aria-labelledby={labelledBy}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        // The board answers a press on itself, and another look keeps what is open; a press elsewhere closes the card.
        onInteractOutside={(event) => {
          const pressed = event.target as Element
          if (stage?.contains(pressed) || pressed.closest(".wiki-map-looks")) event.preventDefault()
        }}
      >
        <div className="wiki-map-card-body" key={subject}>
          {children}
        </div>
        <PopoverArrow className="wiki-map-card-arrow" width={14} height={8} />
      </PopoverContent>
    </Popover>
  )
}
