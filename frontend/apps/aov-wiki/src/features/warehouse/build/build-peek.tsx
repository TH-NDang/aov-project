import { useEffect, useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react"
import { PopoverAnchor } from "@aov/ui/components/popover"
import { PopoverPoint } from "@aov/ui/components/popover-point"
import { Popover, PopoverContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import "./build-peek.css"

/** How long a mouse rests on a piece before its card opens; the next piece's card follows at once. */
const REST = 140
/** How long the card waits for the pointer to reach another piece. */
const LEAVE = 90
/** The same for a card the pointer may go into, and how long it may pass over other pieces on its way there. */
const LEAVE_OPEN = 180
const PASS = 80

/** The room a card takes beside a piece, with the edge it keeps to the window. */
const CARD_ROOM = 334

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
 * and below in the lower one, else above a piece so wide that neither side has room. Undefined leaves it to the screen.
 */
function sideOf(at: HTMLElement) {
  if (at.dataset.peekSide) return at.dataset.peekSide as "top" | "bottom"
  const own = at.getBoundingClientRect()
  const group = at.closest("[data-peek-group]")?.getBoundingClientRect()
  if (!group) return own.left < CARD_ROOM && window.innerWidth - own.right < CARD_ROOM ? "top" : undefined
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
 *
 * With `sheet` the cards lead on to other pages, so a mouse can go into them, and on a phone each opens as a sheet, or,
 * inside a sheet, as a page of it with a way back.
 */
export function BuildPeek({
  card,
  sheet,
  children,
}: {
  /** The card of a piece; nothing keeps it shut. */
  card: (piece: string) => ReactNode
  /** What the sheet of a piece's card is titled. */
  sheet?: (piece: string) => string
  children: (peek: (piece: string, press?: () => void) => PeekProps) => ReactNode
}) {
  const wide = usePageLayout() === "wide"
  const asSheet = !!sheet && !wide
  const [shown, setShown] = useState<Shown | null>(null)
  // The card keeps its words while it fades or slides away.
  const [last, setLast] = useState<Shown | null>(null)
  if (shown && shown !== last) setLast(shown)
  const content = useRef<HTMLDivElement>(null)
  const returning = useRef(false)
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

  const leave = () => later(sheet ? LEAVE_OPEN : LEAVE, (current) => (current?.held ? current : null))

  function peek(piece: string, press?: () => void): PeekProps {
    return {
      "data-peek": "",
      onPointerDown: ({ pointerType }) => {
        touch.current = pointerType !== "mouse"
      },
      onClick: ({ currentTarget, detail }) => {
        window.clearTimeout(timer.current)
        press?.()
        setShown({ piece, at: currentTarget, held: !press || touch.current })
        // A key goes on into a card that leads somewhere.
        if (sheet && wide && detail === 0)
          requestAnimationFrame(() => content.current?.querySelector<HTMLElement>("a, button")?.focus())
      },
      onPointerEnter: ({ pointerType, currentTarget }) => {
        if (pointerType !== "mouse" || asSheet) return
        later(!shown ? REST : sheet ? PASS : 0, (current) =>
          current?.held && current.piece === piece ? current : { piece, at: currentTarget, held: false },
        )
      },
      onPointerLeave: ({ pointerType }) => {
        if (pointerType === "mouse" && !asSheet) leave()
      },
      onFocus: ({ currentTarget }) => {
        if (!asSheet && !returning.current && currentTarget.matches(":focus-visible"))
          setShown({ piece, at: currentTarget, held: false })
      },
      onBlur: () => setShown((current) => (current?.held ? current : null)),
    }
  }

  const body = last && card(last.piece)
  return (
    <Popover
      open={!!shown && !!body}
      onOpenChange={(open) => !open && setShown(null)}
      mobileDrawer={asSheet}
      historyEntry={asSheet}
    >
      {last && !asSheet && <PopoverAnchor virtualRef={{ current: last.at }} />}
      {children(peek)}
      <PopoverContent
        ref={content}
        className="wiki-build-peek"
        drawerTitle={(last && sheet?.(last.piece)) ?? ""}
        data-held={last?.held || !!sheet || undefined}
        side={(last && sideOf(last.at)) ?? (wide && !touch.current ? "right" : "top")}
        sideOffset={2}
        arrowPadding={10}
        // Clear of the header and, on a phone, of the bars at the foot of the screen.
        collisionPadding={
          wide ? { top: 68, right: 12, bottom: 12, left: 12 } : { top: 60, right: 12, bottom: 124, left: 12 }
        }
        hideWhenDetached
        {...(sheet ? {} : { role: "note", "aria-live": "polite" })}
        onPointerEnter={() => sheet && window.clearTimeout(timer.current)}
        onPointerLeave={() => sheet && leave()}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          // Back to the piece, which is not to open its card again.
          if (!last?.held || !sheet || (wide && document.activeElement !== document.body)) return
          returning.current = true
          last.at.focus({ preventScroll: true })
          returning.current = false
        }}
        onInteractOutside={(event) => {
          // Another piece opens its own card; closing this one first would only make it blink.
          if ((event.target as Element).closest?.("[data-peek]")) event.preventDefault()
        }}
      >
        <div className="wiki-build-peek-text">{body}</div>
        {!asSheet && <PopoverPoint />}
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
