import { useMemo, type HTMLAttributes, type ReactNode, type RefObject } from "react"
import { Popover, PopoverAnchor, PopoverArrow, PopoverContent } from "@aov/ui/components/popover"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useCardPlace } from "./use-card-place"
import { useSheetSize } from "./use-sheet-size"
import "./map-card.css"

/** The board on the stage. */
const fieldOf = (stage: HTMLElement | null) => stage?.querySelector(".wiki-map-stage-board") ?? null

/** How far a docked card keeps from the edges of the stage, and how wide it is at most (map-card.css), in pixels. */
const EDGE = 12
/** How much of the stage a docked card takes from its left. */
export const DOCK = EDGE + 360

/**
 * What the reader chose on the board, floating over it: on a wide screen a card beside the place with its point
 * towards it, on a phone a drawer from below. The map stays in view and in use under both, so the next place can be
 * pressed without closing the first, and nothing on the page moves. By its title bar the card can be dragged to where
 * it covers nothing the reader looks at, and the drawer pulled lower or higher.
 */
export function MapCard({
  open,
  onClose,
  anchor,
  clear = 22,
  narrow = false,
  docked,
  titled = false,
  actions,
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
  /**
   * For what is read from the whole map and not from one place: stands at the lower left of the stage, over the list and
   * the blue base, or at its lower right, over the button that opens it there.
   */
  docked?: "left" | "right"
  /** The content has a title bar and scrolls under it by itself, as the text about a place does. */
  titled?: boolean
  /** What the card hears of the pointer on a wide screen. */
  actions?: Pick<HTMLAttributes<HTMLElement>, "onPointerEnter" | "onPointerLeave" | "onPointerDownCapture">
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
  const corner = useMemo(() => {
    const getBoundingClientRect = () => {
      const box = stage?.getBoundingClientRect()
      return new DOMRect(
        (docked === "right" ? box?.right : box?.left) ?? 0,
        (fieldOf(stage)?.getBoundingClientRect().bottom ?? 0) - EDGE,
        0,
        0,
      )
    }
    return { current: { getBoundingClientRect } }
  }, [stage, docked])
  const field = fieldOf(stage)
  const { put, anchor: spot, onPointerDown } = useCardPlace(open && !compact, stage)
  const sheet = useSheetSize(open && compact, onClose)
  if (compact)
    return (
      <PublicDrawer open={open} onOpenChange={(next) => !next && onClose()} modal={false} historyEntry={false}>
        <PublicDrawerContent
          className="wiki-map-drawer"
          data-titled={titled || undefined}
          data-size={sheet.size}
          style={sheet.style}
          onPointerDownCapture={titled ? sheet.onPointerDownCapture : undefined}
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
  const tall = (docked || put) && field
  return (
    <Popover open={open} onOpenChange={(next) => !next && onClose()}>
      <PopoverAnchor virtualRef={put ? spot : docked ? corner : (anchor as RefObject<HTMLElement>)} />
      <PopoverContent
        className="wiki-map-card"
        data-narrow={narrow || undefined}
        data-titled={titled || undefined}
        side={docked === "right" && !put ? "left" : "right"}
        align={put ? "start" : docked ? "end" : "center"}
        sideOffset={put ? 0 : docked ? EDGE : clear}
        // Where the reader put it is kept inside the stage already.
        avoidCollisions={!put}
        collisionBoundary={docked ? stage : field}
        style={tall ? { maxHeight: Math.min(620, field.clientHeight - 2 * EDGE) } : undefined}
        collisionPadding={12}
        {...actions}
        onPointerDown={titled ? onPointerDown : undefined}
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
        {!docked && !put && <PopoverArrow className="wiki-map-card-arrow" width={14} height={8} />}
      </PopoverContent>
    </Popover>
  )
}
