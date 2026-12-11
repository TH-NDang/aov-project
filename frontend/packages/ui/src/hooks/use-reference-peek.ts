import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react"

/** How a card came to be open: a resting pointer, the keyboard's focus, a click, or a finger. */
export type PeekOpener = "hover" | "focus" | "press" | "touch"

/** A pointer has to rest this long on a name before its card opens, so a pointer passing over a text opens nothing. */
export const PEEK_OPEN_DELAY = 320
/** Once one card is open, or has just closed, the next name the pointer rests on opens its card this soon. */
export const PEEK_SWITCH_DELAY = 90
/** A card opened by the pointer waits this long after the pointer leaves, so it can be reached. */
export const PEEK_CLOSE_DELAY = 260
const WARM_FOR = 500
/** How long the pointer may linger on its way to the card before the card gives up and closes. */
const CORRIDOR_PATIENCE = 900

type Point = { x: number; y: number }

/** The card open on the page: one at a time. */
let shown: { owner: symbol; close: () => void } | null = null
/** Until when a card was open, so the pointer moving on to the next name opens it quickly. */
let warmUntil = 0
/** The way from a name to its card while the pointer travels it: names under it open nothing meanwhile. */
let corridor: { owner: symbol; contains: (point: Point) => boolean } | null = null

const now = () => performance.now()

function cross(o: Point, a: Point, b: Point) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

/** The smallest convex shape around the points, in order. */
export function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (sorted.length < 3) return sorted
  const lower: Point[] = []
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower.at(-2)!, lower.at(-1)!, point) <= 0) lower.pop()
    lower.push(point)
  }
  const upper: Point[] = []
  for (const point of sorted.reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2)!, upper.at(-1)!, point) <= 0) upper.pop()
    upper.push(point)
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)]
}

/** Whether a point lies inside, or on the edge of, a convex shape given in order. */
export function insideHull(hull: Point[], point: Point) {
  if (hull.length < 3) return false
  for (let index = 0; index < hull.length; index++) {
    if (cross(hull[index]!, hull[(index + 1) % hull.length]!, point) < 0) return false
  }
  return true
}

/**
 * The shape between where the pointer left a name and the card of that name: a pointer inside it is on its way to the
 * card. A few pixels around the point of leaving forgive a hand that wobbles.
 */
export function corridorShape(exit: Point, card: DOMRect): Point[] {
  const give = 8
  return convexHull([
    { x: exit.x - give, y: exit.y },
    { x: exit.x + give, y: exit.y },
    { x: exit.x, y: exit.y - give },
    { x: exit.x, y: exit.y + give },
    { x: card.left, y: card.top },
    { x: card.right, y: card.top },
    { x: card.right, y: card.bottom },
    { x: card.left, y: card.bottom },
  ])
}

/**
 * When a name's card opens and closes. A pointer that rests on the name opens it, after a wait the first time and almost
 * at once while another card is open; it stays while the pointer travels to it, and names the pointer crosses on the
 * way open nothing. The keyboard's focus opens it at once. A click or a finger opens it to stay until the reader closes
 * it or taps elsewhere. Only one card is open on a page.
 */
export function useReferencePeek() {
  const [state, setState] = useState<{ open: boolean; by?: PeekOpener }>({ open: false })
  const owner = useRef(Symbol("peek"))
  const trigger = useRef<HTMLElement | null>(null)
  const content = useRef<HTMLDivElement | null>(null)
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const stopTravel = useRef<(() => void) | undefined>(undefined)
  // The kind of pointer that last came down on the name, and whether the card was open at that moment.
  const press = useRef<{ pointer: string; wasOpen: boolean }>({ pointer: "", wasOpen: false })
  // Between a press on the name and its click: the focus the press gives the name opens nothing by itself.
  const pressing = useRef(false)
  const opened = useRef(state)
  opened.current = state

  const endTravel = useCallback(() => {
    stopTravel.current?.()
    stopTravel.current = undefined
    if (corridor?.owner === owner.current) corridor = null
  }, [])
  const cancelOpen = useCallback(() => {
    clearTimeout(openTimer.current)
    openTimer.current = undefined
  }, [])
  const cancelClose = useCallback(() => clearTimeout(closeTimer.current), [])

  const hide = useCallback(() => {
    cancelOpen()
    cancelClose()
    endTravel()
    if (shown?.owner === owner.current) {
      shown = null
      warmUntil = now() + WARM_FOR
    }
    setState((current) => (current.open ? { open: false } : current))
  }, [cancelOpen, cancelClose, endTravel])

  const show = useCallback(
    (by: PeekOpener) => {
      cancelOpen()
      cancelClose()
      if (shown && shown.owner !== owner.current) shown.close()
      shown = { owner: owner.current, close: hide }
      setState({ open: true, by })
    },
    [cancelOpen, cancelClose, hide],
  )

  const scheduleClose = useCallback(
    (delay = PEEK_CLOSE_DELAY) => {
      cancelClose()
      closeTimer.current = setTimeout(() => {
        const active = trigger.current?.ownerDocument.activeElement ?? null
        if (opened.current.by === "focus" && (active === trigger.current || content.current?.contains(active))) return
        hide()
      }, delay)
    },
    [cancelClose, hide],
  )

  useEffect(
    () => () => {
      clearTimeout(openTimer.current)
      clearTimeout(closeTimer.current)
      stopTravel.current?.()
      if (corridor?.owner === owner.current) corridor = null
      if (shown?.owner === owner.current) shown = null
    },
    [],
  )

  /** Starts the wait before the card opens for a resting pointer, unless the pointer is on its way to another card. */
  const rest = (point: Point) => {
    if (opened.current.open || openTimer.current) return
    if (corridor && corridor.owner !== owner.current && corridor.contains(point)) return
    const quick = (shown && shown.owner !== owner.current) || now() < warmUntil
    openTimer.current = setTimeout(
      () => {
        openTimer.current = undefined
        show("hover")
      },
      quick ? PEEK_SWITCH_DELAY : PEEK_OPEN_DELAY,
    )
  }

  /** The pointer left the name: the card waits while the pointer travels towards it, and closes otherwise. */
  const leave = (exit: Point) => {
    cancelOpen()
    if (!opened.current.open || opened.current.by !== "hover") return
    const card = content.current?.getBoundingClientRect()
    if (!card || card.width === 0) return scheduleClose()
    const shape = corridorShape(exit, card)
    const contains = (point: Point) => insideHull(shape, point)
    endTravel()
    corridor = { owner: owner.current, contains }
    const doc = trigger.current?.ownerDocument ?? document
    const move = (event: PointerEvent) => {
      if (content.current?.contains(event.target as Node)) return endTravel()
      if (!contains({ x: event.clientX, y: event.clientY })) {
        endTravel()
        scheduleClose(80)
      }
    }
    doc.addEventListener("pointermove", move)
    stopTravel.current = () => doc.removeEventListener("pointermove", move)
    scheduleClose(CORRIDOR_PATIENCE)
  }

  const triggerProps = {
    onPointerEnter: (event: ReactPointerEvent) => {
      if (event.pointerType === "touch" || event.buttons !== 0) return
      if (opened.current.open) cancelClose()
      rest({ x: event.clientX, y: event.clientY })
    },
    // A pointer that came over the name while it was on its way to another card opens it once it stops travelling.
    onPointerMove: (event: ReactPointerEvent) => {
      if (event.pointerType === "touch" || event.buttons !== 0) return
      if (opened.current.open && opened.current.by === "hover") {
        cancelClose()
        endTravel()
      }
      rest({ x: event.clientX, y: event.clientY })
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType === "touch") return
      leave({ x: event.clientX, y: event.clientY })
    },
    onPointerDown: (event: ReactPointerEvent) => {
      press.current = { pointer: event.pointerType, wasOpen: opened.current.open }
      pressing.current = true
      cancelOpen()
    },
    onPointerCancel: () => {
      pressing.current = false
    },
    // Only the keyboard's focus opens the card; a press focuses the name too, and its click decides.
    onFocus: () => {
      if (!pressing.current) show("focus")
    },
    onBlur: (event: ReactFocusEvent) => {
      pressing.current = false
      if (opened.current.by !== "focus") return
      if (content.current?.contains(event.relatedTarget as Node | null)) return
      scheduleClose(120)
    },
    onKeyDown: (event: ReactKeyboardEvent) => {
      if (event.key === "Escape" && opened.current.open) {
        event.preventDefault()
        hide()
      }
    },
  }

  const contentProps = {
    onPointerEnter: () => {
      cancelClose()
      endTravel()
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType !== "touch" && opened.current.by === "hover") scheduleClose()
    },
    onFocusCapture: cancelClose,
    onBlurCapture: (event: ReactFocusEvent) => {
      const next = event.relatedTarget as Node | null
      if (opened.current.by === "focus" && next !== trigger.current && !content.current?.contains(next))
        scheduleClose(120)
    },
  }

  return {
    open: state.open,
    by: state.by,
    show,
    hide,
    trigger,
    content,
    triggerProps,
    contentProps,
    /** The kind of pointer of the last press on the name, and whether the card was open when it came down. */
    lastPress: () => {
      pressing.current = false
      return press.current
    },
  }
}
