import { useEffect, useMemo, useRef, type RefObject } from "react"
import type { MapContent } from "@aov/ui/lib/battle-map"
import { frontOf, soldiersAt, steadyTime } from "@aov/ui/lib/map-waves"
import type { ReliefRenderer } from "./relief/gl-kit"
import type { Battle, March } from "./use-battle"
import type { MatchClock } from "./use-match-clock"

/** How long the meeting places take to a new spot once a tower has fallen, in milliseconds. */
const SHIFT = 1400
/** Between two pictures of the walking soldiers, in milliseconds: they are small, so half the screen's rate will do. */
const BEAT = 1000 / 31
/** From this speed of the clock on a wave would only flash by, so each stands where it fights. */
const BLUR = 60

/** A time with soldiers on every lane, for a map that shows everything at once and no time in particular. */
const SAMPLE = 65

/** The soldiers of the shown time, if any are to be seen: by the running clock when it is the one the board follows. */
export function useMarchOf(
  content: MapContent,
  { lanes, fallen, clearers }: Battle,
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
    () => ({ content, lanes, fallen, clearers, seconds, live }),
    [content, lanes, fallen, clearers, seconds, live],
  )
}

const eased = (share: number) => 1 - (1 - share) ** 3

/**
 * Walks the soldiers over the relief: with the running clock, and to their new meeting places when the lanes change. They
 * rest while nobody can see them.
 */
export function useMarch(
  stage: RefObject<HTMLElement | null>,
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  { content, lanes, fallen, clearers, seconds, live }: March,
  redraw: () => void,
) {
  /** The meeting places as last drawn, by lane. */
  const fronts = useRef<ReadonlyMap<string, number>>(new Map())
  useEffect(() => {
    if (!ready || !renderer.current) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const goal = new Map(lanes.map((lane) => [lane.lane.code, frontOf(lane, fallen, clearers).at]))
    const from = new Map([...goal].map(([code, at]) => [code, fronts.current.get(code) ?? at]))
    const moves = !still && [...goal].some(([code, at]) => from.get(code) !== at)
    const start = performance.now()
    const show = (now: number) => {
      const share = moves ? eased(Math.min(1, (now - start) / SHIFT)) : 1
      fronts.current = new Map([...goal].map(([code, at]) => [code, from.get(code)! + (at - from.get(code)!) * share]))
      const time = live ? live.now() : seconds
      const at = time == null ? null : live && live.speed >= BLUR ? steadyTime(content, time) : time
      renderer.current?.march(
        at == null ? [] : soldiersAt(content, lanes, at, fallen, clearers, fronts.current),
        at ?? 0,
      )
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
  }, [stage, renderer, ready, content, lanes, fallen, clearers, seconds, live, redraw])
}
