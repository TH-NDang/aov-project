import { useEffect, useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react"
import { Popover, PopoverAnchor, PopoverContent } from "@aov/ui/components/popover"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import "./build-peek.css"

/** How long a mouse rests on a piece before its card opens; the next piece's card follows at once. */
const REST = 140
/** How long the card waits for the pointer to reach another piece. */
const LEAVE = 90

/** The room a card needs beside a whole group of pieces. */
const CARD_ROOM = 350

/** What a card is placed against: the piece, or the edge of its group at the piece's height. */
interface Anchor {
  contextElement: HTMLElement
  getBoundingClientRect: () => DOMRect
}

/** The piece whose card is open and where the card stands. */
interface Shown {
  piece: string
  at: Anchor
  /** The card stands clear of every piece, beside their whole group. */
  clear: boolean
  /** Opened by a press, so it stays until another piece or a press elsewhere, and its links can be reached. */
  held: boolean
}

/**
 * Where the card of a piece stands: beside the group it is one of (`data-peek-group`) where the window has room there,
 * so that no other piece is ever under it, else beside the piece itself.
 */
function place(piece: HTMLElement): Pick<Shown, "at" | "clear"> {
  const group = piece.closest("[data-peek-group]")
  const clear = !!group && window.innerWidth - group.getBoundingClientRect().right >= CARD_ROOM
  return {
    clear,
    at: {
      contextElement: piece,
      getBoundingClientRect: () => {
        const own = piece.getBoundingClientRect()
        return clear ? new DOMRect(group.getBoundingClientRect().right, own.top, 0, own.height) : own
      },
    },
  }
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
 * Pieces of a build that read themselves in a card beside them, so that choosing one never sends the reader elsewhere
 * on the page to learn what it does. A mouse resting on a piece or the keyboard reaching it opens the card; pressing the
 * piece does what the caller gives (`press`) and leaves the card open, unless it would then lie over the pieces a mouse
 * goes to next. One card serves all the pieces, so it moves from one to the next. For a finger it stands above the piece.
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
    if (shown && !shown.at.contextElement.isConnected) setShown(null)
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
        const { at, clear } = place(currentTarget)
        setShown({ piece, at, clear, held: !press || clear || touch.current })
      },
      onPointerEnter: ({ pointerType, currentTarget }) => {
        if (pointerType !== "mouse") return
        later(shown ? 0 : REST, (current) =>
          current?.held && current.piece === piece ? current : { piece, ...place(currentTarget), held: false },
        )
      },
      onPointerLeave: ({ pointerType }) => {
        if (pointerType === "mouse") later(LEAVE, (current) => (current?.held ? current : null))
      },
      onFocus: ({ currentTarget }) => {
        if (currentTarget.matches(":focus-visible")) setShown({ piece, ...place(currentTarget), held: false })
      },
      onBlur: () => setShown((current) => (current?.held ? current : null)),
    }
  }

  const body = shown && card(shown.piece)
  const aside = shown?.clear || (wide && !touch.current)
  return (
    <Popover open={!!body} onOpenChange={(open) => !open && setShown(null)}>
      {shown && <PopoverAnchor virtualRef={{ current: shown.at }} />}
      {children(peek)}
      <PopoverContent
        className="wiki-build-peek"
        data-held={shown?.held || undefined}
        side={aside ? "right" : "top"}
        sideOffset={shown?.clear ? 28 : aside ? 10 : 8}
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
        {body}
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
