import { useEffect, useMemo, useRef, type RefObject } from "react"
import type { MapPatrol, Standing } from "@aov/ui/lib/battle-map"
import { REAL_PACE, SHOW_PACE, strideAt, wayOf, type Stride } from "@aov/ui/lib/map-patrol"
import type { ReliefRenderer } from "./relief/gl-kit"
import { BLUR } from "./use-march"
import type { MatchClock } from "./use-match-clock"
import { UNSURE } from "./use-standing"

/** Between two pictures of the walking monster, in milliseconds: it goes on by itself, so it is kept cheap. */
const BEAT = 1000 / 25

/**
 * When a monster on patrol is seen: so many seconds after it set out, read anew for every picture while the clock runs.
 * Null has it tell its whole way over and over, for a map that shows no such time.
 */
export type PatrolTime = number | (() => number) | null

export function usePatrolTime(
  patrol: MapPatrol | null,
  /** The time of the match at which the reader has stopped the clock, or null when the map shows none like that. */
  stopped: number | null,
  clock: MatchClock | null,
): PatrolTime {
  const from = patrol?.seconds
  const now = clock && clock.speed < BLUR ? clock.now : null
  const rests = clock ? null : stopped
  return useMemo(() => {
    if (from == null) return null
    if (now) return () => now() - from
    return rests == null ? null : rests - from
  }, [from, now, rests])
}

/** How many sparks the light a monster leaps in draws behind it. */
export const SPARKS = 11
/** The part of a leap in which the light flies; before and after, the monster goes into it and comes out. */
const FLIGHT = { from: 0.14, long: 0.72 }
/** How much later each spark flies than the one before, as a share of the flight. */
const LAG = 0.034
/** How high the light flies, as a share of the width of the board. */
const HIGH = 0.055

const within = (share: number) => Math.min(1, Math.max(0, share))

/** Moves the signs of the monster with it: its icon and name, the light it leaps in and the gates at both ends. */
function follow(field: HTMLElement, { x, y, leap, rises }: Stride, head: number) {
  const flown = leap ? (leap.share - FLIGHT.from) / FLIGHT.long : 0
  const spotOf = (behind: number) => {
    if (!leap) return { x, y, lift: 0 }
    const share = within(flown - behind * LAG)
    const eased = share * share * (3 - 2 * share)
    const mixed = (key: "x" | "y") => leap.from[key] + (leap.to[key] - leap.from[key]) * eased
    return { x: mixed("x"), y: mixed("y"), lift: 4 * eased * (1 - eased) * HIGH * field.clientWidth }
  }
  const bright = leap ? within(flown * 8 + 0.4) * within((1 - flown) * 8 + 0.4) : 0
  for (const element of field.querySelectorAll<HTMLElement>("[data-walks]")) {
    const part = element.dataset.walks!
    if (part === "from" || part === "to") {
      const at = rises ? { x, y } : leap?.[part]
      const open = leap ? within(1 - Math.abs(leap.share - (part === "from" ? 0.14 : 0.86)) / 0.3) : rises ? 1 : 0
      if (at) Object.assign(element.dataset, { x: at.x, y: at.y })
      element.style.opacity = String(open)
      element.style.setProperty("--grown", String(0.6 + 0.4 * open))
      continue
    }
    const spark = part ? Number(part) : null
    const at = spotOf(spark ?? 0)
    Object.assign(element.dataset, { x: at.x, y: at.y, lift: at.lift.toFixed(1), head })
    if (spark == null) {
      // The rift lies in the far corner of the board, where they would cover what comes out of it.
      element.style.opacity = rises ? "0" : ""
      continue
    }
    const left = 1 - spark / SPARKS
    element.style.opacity = String(bright * left)
    element.style.setProperty("--grown", String(0.35 + 0.65 * left))
  }
}

/**
 * Walks the big monster on patrol over the board, through its gates in a flight of light. By the clock of the match it
 * goes as fast as in the game; without one it tells its whole way over and over, as another monster of its group each
 * time. It rests while nobody can see it, and stands at the end of its way for readers who asked for less motion.
 */
export function usePatrol(
  stage: RefObject<HTMLElement | null>,
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  standings: readonly Standing[],
  time: PatrolTime,
  redraw: () => void,
) {
  const walker = standings.find(({ patrol }) => patrol)
  const way = useMemo(() => (walker?.patrol ? wayOf(walker.patrol) : null), [walker?.patrol])
  /** How much of its way it has told, in seconds, so it carries on when something else on the board changes. */
  const told = useRef(0)
  useEffect(() => {
    if (!walker || !way) {
      told.current = 0
      return
    }
    const { forms, certain, spot } = walker
    const drawn = renderer.current
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const strideNow = (): Stride => {
      if (time != null) return strideAt(way, typeof time === "number" ? time : time(), REAL_PACE)
      if (still) return { x: spot.x, y: spot.y, turn: -45, shown: 1, rises: false, leap: null, turns: 0 }
      return strideAt(way, told.current, SHOW_PACE, true)
    }
    const show = () => {
      const stride = strideNow()
      const { x, y, turn } = stride
      const { code } = forms[stride.turns % forms.length]!
      drawn?.walk({ code, x, y, turn, shown: stride.shown * (certain ? 1 : UNSURE) })
      if (stage.current) follow(stage.current, stride, drawn?.headAt(x, y) || 0)
      redraw()
    }
    show()
    let frame = 0
    let last = performance.now()
    const step = (now: number) => {
      frame = requestAnimationFrame(step)
      if (now - last < BEAT) return
      const box = stage.current?.getBoundingClientRect()
      const seen = !!box && box.bottom > 0 && box.top < window.innerHeight
      if (seen) told.current += Math.min(0.1, (now - last) / 1000)
      last = now
      if (seen) show()
    }
    if (time == null ? !still : typeof time !== "number") frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      drawn?.walk(null)
    }
  }, [stage, renderer, ready, walker, way, time, redraw])
}
