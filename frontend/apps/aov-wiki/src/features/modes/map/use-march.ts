import { useEffect, useMemo, useRef, type RefObject } from "react"
import type { MapContent, MapPoint } from "@aov/ui/lib/battle-map"
import { marchTo, soldiersOf, type Reckoned, type Soldier } from "@aov/ui/lib/map-march"
import { steadyTime } from "@aov/ui/lib/map-waves"
import type { ReliefRenderer } from "./relief/gl-kit"
import { nearest, type Shown } from "./relief/relief-view"
import type { Battle, March } from "./use-battle"
import type { MatchClock } from "./use-match-clock"

/** How long resting soldiers take to their new places once a tower has fallen, in milliseconds. */
const SHIFT = 1400
/** Between two pictures of the walking soldiers, in milliseconds: they are small, so half the screen's rate will do. */
const BEAT = 1000 / 31
/** From this speed of the clock on a wave would only flash by, so each stands where it fights. */
export const BLUR = 60

/** A time with soldiers on every lane, for a map that shows everything at once and no time in particular. */
export const SAMPLE = 70

/** How far from its middle a soldier still takes a press, in pixels, and how high that middle is over the ground. */
const REACH = 18
const MIDDLE = 1

/** The soldier under a point of the board, across and down it, or undefined where none stands close enough. */
export const soldierAt = (soldiers: readonly Soldier[], shown: Shown, at: MapPoint) =>
  nearest(
    soldiers.filter((soldier) => soldier.shown > 0.5),
    shown,
    at,
    { up: MIDDLE, reach: REACH },
  )

/** The soldiers of the shown time, if any are to be seen: by the running clock when it is the one the board follows. */
export function useMarchOf(
  content: MapContent,
  { lanes, fallen, clearers, round }: Battle,
  time: number | null,
  everything: boolean,
  clock: MatchClock | null,
  shown: boolean,
): March {
  const now = clock?.now
  const speed = clock?.speed
  const live = useMemo(() => (shown && now && speed ? { now, speed } : null), [shown, now, speed])
  // While the clock runs its seconds say nothing here, so its ticks start nothing again.
  const seconds = live || !shown ? null : (time ?? (everything ? SAMPLE : null))
  return useMemo(
    () => ({ content, lanes, fallen, clearers, round, seconds, live }),
    [content, lanes, fallen, clearers, round, seconds, live],
  )
}

const eased = (share: number) => 1 - (1 - share) ** 3

/** Soldiers on their way from one picture to the next: who is in both walks over, the others go and come. */
function between(from: readonly Soldier[], to: readonly Soldier[], share: number): Soldier[] {
  const before = new Map(from.map((soldier) => [soldier.id, soldier]))
  const staying = to.map((soldier) => {
    const was = before.get(soldier.id)
    before.delete(soldier.id)
    const mixed = (key: "x" | "y" | "shown" | "stride") =>
      (was?.[key] ?? 0) + (soldier[key] - (was?.[key] ?? 0)) * share
    if (!was) return { ...soldier, shown: soldier.shown * share, shotBy: null }
    return { ...soldier, shotBy: null, x: mixed("x"), y: mixed("y"), shown: mixed("shown"), stride: mixed("stride") }
  })
  return [...staying, ...[...before.values()].map((soldier) => ({ ...soldier, shown: soldier.shown * (1 - share) }))]
}

/**
 * Walks the soldiers over the relief with the running clock, which takes them on from where they are whatever the reader
 * breaks. While the clock rests or when they begin anew, a change takes them over to where they would be. They rest
 * while nobody can see them.
 * `put` stands them on the board. Returns those last drawn.
 */
export function useMarch(
  stage: RefObject<HTMLElement | null>,
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  { content, lanes, fallen, clearers, round, seconds, live }: March,
  put: (soldiers: readonly Soldier[], seconds: number) => void,
  redraw: () => void,
): RefObject<readonly Soldier[]> {
  /** The lanes as last reckoned with the running clock, and the soldiers as last drawn. */
  const reckoned = useRef<Reckoned>(undefined)
  const drawn = useRef<readonly Soldier[]>([])
  const played = useRef(round)
  useEffect(() => {
    if (!ready || !renderer.current) return
    const field = { content, lanes, fallen, clearers }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const from = drawn.current
    const goal = live || seconds == null ? [] : soldiersOf(lanes, marchTo(field, seconds))
    const anew = played.current !== round
    if (anew) reckoned.current = undefined
    played.current = round
    const moves = !still && from.length > 0 && (live ? anew : goal.length > 0)
    const start = performance.now()
    const show = (now: number) => {
      let time = seconds
      let there = goal
      if (live) {
        const at = live.now()
        time = live.speed >= BLUR ? steadyTime(content, at) : at
        reckoned.current = marchTo(field, time, reckoned.current)
        there = soldiersOf(lanes, reckoned.current)
      }
      const share = (now - start) / SHIFT
      drawn.current = moves && share < 1 ? between(from, there, eased(Math.max(0, share))) : there
      put(drawn.current, time ?? 0)
      redraw()
    }
    show(start)
    if (!live && !moves) return
    let frame = 0
    let last = start
    const step = (now: number) => {
      const box = stage.current?.getBoundingClientRect()
      const seen = !!box && box.bottom > 0 && box.top < window.innerHeight
      const done = !live && now - start >= SHIFT
      if (done || (seen && now - last >= BEAT)) {
        last = now
        show(now)
      }
      if (!done) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [stage, renderer, ready, content, lanes, fallen, clearers, round, seconds, live, put, redraw])
  return drawn
}
