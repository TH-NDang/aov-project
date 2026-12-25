import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react"
import { Popover, PopoverAnchor, PopoverContent } from "@aov/ui/components/popover"
import { PopoverPoint } from "@aov/ui/components/popover-point"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import "./build-peek.css"

/** How long a mouse rests on a piece before its card opens; the next piece's card follows at once. */
const REST = 140
/** How long the card waits for the pointer to reach another piece. */
const LEAVE = 90

/** The piece whose card is open and where the card stands. */
interface Shown {
  piece: string
  /** The element the card points at. */
  at: HTMLElement
  /** Opened by a press, so it stays until another piece or a press elsewhere, and its links can be reached. */
  held: boolean
}

type Place = Pick<ComponentProps<typeof PopoverContent>, "side" | "align">

/** The width of a card with the room it keeps from the edge of the window (build-peek.css). */
const CARD_ROOM = 332

/**
 * Where the card of a piece stands: right by it, on the side where it covers the fewest of the pieces the reader goes to
 * next. A choice that opened from a spot (`data-peek-at`) has the other choices in a line with it, so its card stands
 * across that line, away from the spot. A spot's card stands away from its choices, and like that of any piece of a
 * group (`data-peek-group`) outward: above in the upper half of the group, below in the lower half. A piece in a row of
 * its kind asks for a card above it (`data-peek-above`). Null leaves the side to the screen, and "none" says that there
 * is no room for a card but over the choices.
 */
function place(at: HTMLElement): Place | "none" | null {
  const spot = at.closest<HTMLElement>("[data-peek-at]")
  const own = at.getBoundingClientRect()
  const choices = spot?.querySelector<HTMLElement>("[role=group]")
  if (spot && choices) {
    const [from, open] = [spot.getBoundingClientRect(), choices.getBoundingClientRect()]
    const under = open.top >= from.bottom
    const after = open.left > from.left
    if (at === spot) {
      if (under) return { side: "top" }
      const room = after ? from.right : window.innerWidth - from.left
      return room < CARD_ROOM ? "none" : { side: "top", align: after ? "end" : "start" }
    }
    return { side: under ? "bottom" : after ? "right" : "left" }
  }
  if (at.hasAttribute("data-peek-above")) return { side: "top" }
  const group = at.closest("[data-peek-group]")?.getBoundingClientRect()
  return group ? { side: own.top + own.bottom < group.top + group.bottom ? "top" : "bottom" } : null
}

/** What the card of a button points at: the whole spot when it is the button of one. */
const pieceOf = (button: HTMLElement) =>
  button.parentElement?.hasAttribute("data-peek-at") ? button.parentElement : button

/** The room a piece takes, with the marks that stand over its edge. */
function bounds(at: HTMLElement) {
  const rects = [at, ...at.querySelectorAll(":scope > button > *")].map((part) => part.getBoundingClientRect())
  const [left, top] = [Math.min(...rects.map((rect) => rect.left)), Math.min(...rects.map((rect) => rect.top))]
  return new DOMRect(
    left,
    top,
    Math.max(...rects.map((rect) => rect.right)) - left,
    Math.max(...rects.map((rect) => rect.bottom)) - top,
  )
}

/** What a piece's button takes to open its card. */
export interface PeekProps {
  "data-peek": ""
  onPointerDown: (event: PointerEvent<HTMLElement>) => void
  onClick: (event: MouseEvent<HTMLElement>) => void
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void
  onFocus: (event: FocusEvent<HTMLElement>) => void
  onBlur: () => void
}

/**
 * Pieces of a build that read themselves in a card right by them, with a point towards the piece, so that choosing one
 * never sends the reader elsewhere on the page to learn what it does. A mouse resting on a piece or the keyboard reaching it opens the card; pressing the
 * piece does what the caller gives (`press`) and leaves the card open. A mouse goes through the card of a piece it only
 * rests on, to the pieces under it. One card serves all the pieces, so it moves from one to the next. For a finger it stands above the piece.
 */
export function BuildPeek({
  card,
  children,
}: {
  /** The card of a piece; nothing keeps it shut. */
  card: (piece: string) => ReactNode
  children: (peek: (piece: string, press?: () => void) => PeekProps) => ReactNode
}) {
  const wide = usePageLayout() === "wide"
  const [shown, setShown] = useState<Shown | null>(null)
  const [placed, setPlaced] = useState<ReturnType<typeof place>>(null)
  const timer = useRef<number>(undefined)
  const touch = useRef(false)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // A piece that is no longer offered takes its card along.
  useEffect(() => {
    if (shown && !shown.at.isConnected) setShown(null)
  }, [shown, children])
  // Read once the press has opened or closed the choices of a spot.
  useLayoutEffect(() => {
    if (shown) setPlaced(place(shown.at))
  }, [shown])
  const at = shown?.at
  const anchor = useMemo(() => at && { contextElement: at, getBoundingClientRect: () => bounds(at) }, [at])

  function later(wait: number, next: (current: Shown | null) => Shown | null) {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setShown(next), wait)
  }

  function peek(piece: string, press?: () => void): PeekProps {
    return {
      "data-peek": "",
      onPointerDown: ({ pointerType }) => {
        touch.current = pointerType !== "mouse"
      },
      onClick: ({ currentTarget }) => {
        window.clearTimeout(timer.current)
        press?.()
        // A choice goes away once picked, and its spot then holds the piece.
        const spot = currentTarget.closest<HTMLElement>("[data-peek-at]")
        setShown({ piece, at: spot ?? currentTarget, held: !press || !!spot || touch.current })
      },
      onPointerEnter: ({ pointerType, currentTarget }) => {
        if (pointerType !== "mouse") return
        later(shown ? 0 : REST, (current) =>
          current?.held && current.piece === piece ? current : { piece, at: pieceOf(currentTarget), held: false },
        )
      },
      onPointerLeave: ({ pointerType }) => {
        if (pointerType === "mouse") later(LEAVE, (current) => (current?.held ? current : null))
      },
      onFocus: ({ currentTarget }) => {
        if (currentTarget.matches(":focus-visible")) setShown({ piece, at: pieceOf(currentTarget), held: false })
      },
      onBlur: () => setShown((current) => (current?.held ? current : null)),
    }
  }

  const body = shown && placed !== "none" && card(shown.piece)
  const { side, align } = placed && placed !== "none" ? placed : {}
  return (
    <Popover open={!!body} onOpenChange={(open) => !open && setShown(null)}>
      {anchor && <PopoverAnchor virtualRef={{ current: anchor }} />}
      {children(peek)}
      <PopoverContent
        className="wiki-build-peek"
        data-held={shown?.held || undefined}
        side={side ?? (wide && !touch.current ? "right" : "top")}
        align={align ?? "center"}
        sideOffset={2}
        arrowPadding={10}
        // Clear of the header and, on a phone, of the bars at the foot of the screen.
        collisionPadding={
          wide ? { top: 68, right: 12, bottom: 12, left: 12 } : { top: 60, right: 12, bottom: 124, left: 12 }
        }
        hideWhenDetached
        role="note"
        aria-live="polite"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          // Another piece opens its own card; closing this one first would only make it blink.
          if ((event.target as Element).closest?.("[data-peek]")) event.preventDefault()
        }}
      >
        <div className="wiki-build-peek-text">{body}</div>
        <PopoverPoint />
      </PopoverContent>
    </Popover>
  )
}

/** The card of one piece: its picture, its name with a line under it, then what it does. */
export function PeekCard({
  art,
  name,
  line,
  children,
}: {
  art: ReactNode
  name: string
  line?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <div className="wiki-build-peek-head">
        {art}
        <div>
          <strong>{name}</strong>
          {line && <span>{line}</span>}
        </div>
      </div>
      <div className="wiki-build-peek-body">{children}</div>
    </>
  )
}
