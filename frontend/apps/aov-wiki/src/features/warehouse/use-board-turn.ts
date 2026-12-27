import { startTransition, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react"
import { flushSync } from "react-dom"
import { bringContentTop } from "@aov/ui/lib/content-top"
import type { WarehouseGroup } from "../../lib/warehouse-types"
import { boardWay, fingerPath, goesOver, neighbourGroup, type BoardWay } from "./item-board-turn"

/** A turn of the board from one group to another: which one it leaves and the way it runs, until both have come to rest. */
interface Turn {
  group: string
  leaving: string | null
  way: BoardWay | null
}

/** The board under a finger: the group that comes with it, if there is one that way, and whether it has come to rest. */
interface Swipe {
  beside: string | null
  step: 1 | -1
  landed?: "over" | "back"
}

/** A finger on the board: where it came down, where it last was and when, and how fast it goes. */
interface Finger {
  id: number
  x: number
  y: number
  last: { x: number; at: number }
  speed: number
  /** Measured as it takes hold of the board: how wide that is, and how far down the board beside it starts. */
  hold: { width: number; drop: number } | null
}

const FACE = ":scope > .wiki-item-board-face"
/** How the board comes to rest once the finger lets go. */
const LANDING = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" } as const
/** How much of the finger's way the board goes past its first or last group, where nothing comes with it. */
const STRETCH = 0.2

const facesOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>(FACE)]

/**
 * How far under its own top the board beside should stand to be seen from its first row: a reader deep in a long group
 * has the start of it far above the screen. It is the place `bringContentTop` gives it once it has the page to itself.
 */
function firstRow(root: HTMLElement) {
  const top = root.getBoundingClientRect().top
  const bar = root.closest(".wiki-warehouse-page")?.querySelector(".wiki-filter-bar")
  if (!bar || top >= bar.getBoundingClientRect().bottom) return 0
  return Math.max(0, (Number.parseFloat(getComputedStyle(root).scrollMarginTop) || 0) - top)
}

/**
 * The boards on screen as the shop goes from group to group. A tab makes them run: the new board in from the side its
 * tab stands on, the one before it out the other way. On a phone a finger turns them: the board follows it with the
 * group beside at its edge, and comes to rest on one of the two when let go.
 */
export function useBoardTurn({
  group,
  groups,
  touch,
  onGroup,
}: {
  group: string
  groups: readonly WarehouseGroup[]
  /** A finger may turn the board: the phone's layout. */
  touch: boolean
  onGroup: (group: string) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const finger = useRef<Finger | null>(null)
  const [turn, setTurn] = useState<Turn>({ group, leaving: null, way: null })
  const [swipe, setSwipe] = useState<Swipe | null>(null)
  if (swipe) {
    // The board that came over stays where the finger left it until the page has taken its group.
    if (swipe.landed === "back" || (swipe.landed === "over" && group !== turn.group)) {
      if (swipe.landed === "over") setTurn({ group: swipe.beside ?? turn.group, leaving: null, way: null })
      setSwipe(null)
    }
  } else if (turn.group !== group) {
    const way = boardWay(groups, turn.group, group)
    setTurn({ group, leaving: way && turn.group, way })
  }

  // The run is over once every column has stopped; a reader who asked for less motion has none to wait for.
  useLayoutEffect(() => {
    if (!turn.way || !root.current) return
    let current = true
    const columns = [...root.current.querySelectorAll("[data-shop-column]")]
    void Promise.allSettled(columns.flatMap((column) => column.getAnimations()).map((run) => run.finished)).then(() => {
      if (current) setTurn((now) => ({ ...now, leaving: null, way: null }))
    })
    return () => {
      current = false
    }
  }, [turn.group, turn.way, turn.leaving])

  /** Where the boards stand while the finger is `x` pixels from where it took hold. */
  const place = (x: number) => {
    const hold = finger.current?.hold
    if (!root.current || !swipe || !hold) return []
    return facesOf(root.current).map((face) => {
      const side = face.hasAttribute("data-beside") ? swipe.step : 0
      const at = (left: number) => `translate3d(${side * hold.width + left}px, ${side ? hold.drop : 0}px, 0)`
      return {
        face,
        now: at(swipe.beside ? x : x * STRETCH),
        rest: (over: boolean) => at(over ? -swipe.step * hold.width : 0),
      }
    })
  }
  const carried = () => (finger.current ? finger.current.last.x - finger.current.x : 0)
  const draw = () => {
    for (const { face, now } of place(carried())) face.style.transform = now
  }

  // A board that has just joined stands at the edge before it is first painted; at rest none is moved any more.
  useLayoutEffect(() => {
    if (swipe) {
      draw()
      return
    }
    if (!root.current) return
    for (const face of facesOf(root.current)) {
      face.style.transform = ""
      for (const run of face.getAnimations()) run.cancel()
    }
  })

  const land = (over: boolean) => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const runs = place(carried()).map(({ face, now, rest }) =>
      face.animate([{ transform: now }, { transform: rest(over) }], still ? { ...LANDING, duration: 0 } : LANDING),
    )
    void Promise.allSettled(runs.map((run) => run.finished)).then(() =>
      setSwipe((now) => now && { ...now, landed: over ? "over" : "back" }),
    )
  }
  const release = (event: PointerEvent, cancelled: boolean) => {
    const held = finger.current
    if (!held || held.id !== event.pointerId) return
    if (held.hold && swipe) {
      // A finger that stopped before it was lifted did not flick.
      const speed = event.timeStamp - held.last.at > 80 ? 0 : held.speed
      const over = !cancelled && !!swipe.beside && goesOver(carried(), speed, held.hold.width)
      land(over)
      if (over && swipe.beside) onGroup(swipe.beside)
    }
    finger.current = null
  }
  /** The group beside joins at once, within the finger's own event, so the next one already moves both. */
  const bring = (step: 1 | -1) => flushSync(() => setSwipe({ step, beside: neighbourGroup(groups, turn.group, step) }))
  const handlers = {
    onPointerDown(event: PointerEvent) {
      if (!touch || event.pointerType === "mouse" || !event.isPrimary) return
      // A finger that comes down while the board is still coming to rest finds it there.
      if (swipe && root.current) for (const face of facesOf(root.current)) face.getAnimations().at(-1)?.finish()
      finger.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        last: { x: event.clientX, at: event.timeStamp },
        speed: 0,
        hold: null,
      }
    },
    onPointerMove(event: PointerEvent) {
      const held = finger.current
      if (!held || held.id !== event.pointerId) return
      if (!held.hold) {
        if (swipe || !root.current) return
        const path = fingerPath(event.clientX - held.x, event.clientY - held.y)
        if (!path) return
        if (path === "scroll") {
          finger.current = null
          return
        }
        // The board takes hold where the finger is now, so it does not jump to catch up with it.
        const step = event.clientX < held.x ? 1 : -1
        held.hold = { width: root.current.offsetWidth, drop: firstRow(root.current) }
        held.x = event.clientX
        held.last = { x: event.clientX, at: event.timeStamp }
        bring(step)
        return
      }
      const passed = event.timeStamp - held.last.at
      if (passed > 0) held.speed = (held.speed + (event.clientX - held.last.x) / passed) / 2
      held.last = { x: event.clientX, at: event.timeStamp }
      const step = carried() < 0 ? 1 : -1
      if (swipe && carried() && step !== swipe.step) bring(step)
      else draw()
    },
    onPointerUp: (event: PointerEvent) => release(event, false),
    onPointerCancel: (event: PointerEvent) => release(event, true),
  }
  return { root, turn, swipe, handlers }
}

/**
 * The groups whose boards are kept drawn: the one being read and, for a finger to bring in at once, those on either side
 * of it. The two are drawn in the page's idle time, unseen, once the board has come to rest.
 */
export function useKeptBoards(group: string, groups: readonly WarehouseGroup[], touch: boolean) {
  const [kept, setKept] = useState<readonly string[]>([])
  useEffect(() => {
    if (!touch) return
    const next = [neighbourGroup(groups, group, -1), group, neighbourGroup(groups, group, 1)].filter(
      (code) => code !== null,
    )
    const keep = () => startTransition(() => setKept((now) => (now.join() === next.join() ? now : next)))
    // Safari has no idle callback.
    if (!("requestIdleCallback" in window)) {
      const wait = setTimeout(keep, 400)
      return () => clearTimeout(wait)
    }
    const wait = requestIdleCallback(keep, { timeout: 1500 })
    return () => cancelIdleCallback(wait)
  }, [group, groups, touch])
  return touch ? kept : []
}

/**
 * Another group's board starts from its first row. On a phone a board whose start still shows under the pinned bar stays
 * where it is: moving it would call the header back and slide the tabs away from under the finger.
 */
export function useBoardStart(root: RefObject<HTMLElement | null>, group: string) {
  const shown = useRef(group)
  useLayoutEffect(() => {
    if (shown.current === group) return
    shown.current = group
    const board = root.current
    if (!board) return
    const bar = board.closest(".wiki-warehouse-page")?.querySelector(".wiki-filter-bar")
    if (bar && board.getBoundingClientRect().top >= bar.getBoundingClientRect().bottom) return
    bringContentTop(board)
  }, [root, group])
}
