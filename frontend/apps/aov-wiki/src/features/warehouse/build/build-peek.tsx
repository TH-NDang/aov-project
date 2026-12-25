import { useEffect, useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react"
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

/**
 * The side of a piece its card stands on, where it covers the fewest of the pieces the reader goes to next: the one the
 * piece asks for (`data-peek-side`), else outward for a piece of a group (`data-peek-group`), above in the upper half
 * and below in the lower one. Undefined leaves it to the screen.
 */
function sideOf(at: HTMLElement) {
  if (at.dataset.peekSide) return at.dataset.peekSide as "top" | "bottom"
  const group = at.closest("[data-peek-group]")?.getBoundingClientRect()
  if (!group) return undefined
  const own = at.getBoundingClientRect()
  return own.top + own.bottom < group.top + group.bottom ? "top" : "bottom"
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
 * never sends the reader elsewhere on the page to learn what it does. A mouse resting on a piece or the keyboard
 * reaching it opens the card, and a mouse goes through it to the pieces under it. A tap opens the card as well as doing
 * what the piece does (`press`), and the card stays until the next one. One card serves all the pieces, so it moves from
 * one to the next.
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
  const timer = useRef<number>(undefined)
  const touch = useRef(false)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // A piece that is no longer offered takes its card along.
  useEffect(() => {
    if (shown && !shown.at.isConnected) setShown(null)
  }, [shown, children])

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
        setShown({ piece, at: currentTarget, held: !press || touch.current })
      },
      onPointerEnter: ({ pointerType, currentTarget }) => {
        if (pointerType !== "mouse") return
        later(shown ? 0 : REST, (current) =>
          current?.held && current.piece === piece ? current : { piece, at: currentTarget, held: false },
        )
      },
      onPointerLeave: ({ pointerType }) => {
        if (pointerType === "mouse") later(LEAVE, (current) => (current?.held ? current : null))
      },
      onFocus: ({ currentTarget }) => {
        if (currentTarget.matches(":focus-visible")) setShown({ piece, at: currentTarget, held: false })
      },
      onBlur: () => setShown((current) => (current?.held ? current : null)),
    }
  }

  const body = shown && card(shown.piece)
  return (
    <Popover open={!!body} onOpenChange={(open) => !open && setShown(null)}>
      {shown && <PopoverAnchor virtualRef={{ current: shown.at }} />}
      {children(peek)}
      <PopoverContent
        className="wiki-build-peek"
        data-held={shown?.held || undefined}
        side={(shown && sideOf(shown.at)) ?? (wide && !touch.current ? "right" : "top")}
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
