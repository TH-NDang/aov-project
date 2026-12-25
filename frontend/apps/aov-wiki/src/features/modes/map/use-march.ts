import { useEffect, useMemo, useRef, type RefObject } from "react"
import type { MapContent, MapPoint } from "@aov/ui/lib/battle-map"
import {
  besiegedOf,
  marchTo,
  settled,
  soldiersOf,
  type Besieged,
  type Reckoned,
  type Soldier,
} from "@aov/ui/lib/map-march"
import type { ReliefRenderer } from "./relief/gl-kit"
import { nearest, type Shown } from "./relief/relief-view"
import { SAMPLE, type Battle, type March } from "./use-battle"
import type { MatchClock } from "./use-match-clock"

/** How long resting soldiers take to their new places once a tower has fallen, in milliseconds. */
const SHIFT = 1400
/** Between two pictures of the walking soldiers, in milliseconds: they are small, so half the screen's rate will do. */
const BEAT = 1000 / 31

/** How far from its middle a soldier still takes a press, in pixels, and how high that middle is over the ground. */
const REACH = 18
const MIDDLE = 1

/** How near the time of a resting clock is to what was last seen for that to stay on the board, in seconds. */
const SAME = 4

/** The soldier under a point of the board, across and down it, or undefined where none stands within reach. */
export const soldierAt = (soldiers: readonly Soldier[], shown: Shown, at: MapPoint, reach = REACH) =>
  nearest(
    soldiers.filter((soldier) => soldier.shown > 0.5),
    shown,
    at,
    { up: MIDDLE, reach },
  )

/** The soldiers of the shown time, if any are to be seen: by the running clock when it is the one the board follows. */
export function useMarchOf(
  content: MapContent,
  { lanes, fallen, clearers, kills, round, lost, onFall }: Battle,
  time: number | null,
  everything: boolean,
  clock: MatchClock | null,
  shown: boolean,
): March {
  const now = clock?.now
  const over = lost?.at
  const live = useMemo(() => (shown && over == null && now ? { now } : null), [shown, over, now])
  // While the clock runs its seconds say nothing here, so its ticks start nothing again.
  const seconds = live || !shown ? null : (over ?? time ?? (everything ? SAMPLE : null))
  return useMemo(
    () => ({ content, lanes, fallen, clearers, kills, round, seconds, live, over: over != null, onFall }),
    [content, lanes, fallen, clearers, kills, round, seconds, live, over, onFall],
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

/** The lanes as last reckoned with the running clock, when, and what had been made of them then. */
interface Played extends Pick<March, "fallen" | "clearers" | "kills"> {
  march: Reckoned
  at: number
}

/**
 * Walks the soldiers over the relief with the running clock, which takes them on from where they are whatever the reader
 * breaks. When the clock stops they stay; while it rests or when they begin anew, a change takes them over to where they
 * would be. They rest while nobody can see them.
 * `put` stands them on the board, with the towers they besiege.
 */
export function useMarch(
  stage: RefObject<HTMLElement | null>,
  renderer: RefObject<ReliefRenderer | null>,
  ready: unknown,
  { content, lanes, fallen, clearers, kills, round, seconds, live, over, onFall }: March,
  put: (soldiers: readonly Soldier[], seconds: number, besieged: readonly Besieged[]) => void,
  redraw: () => void,
) {
  const played = useRef<Played>(undefined)
  const begun = useRef({ round, kills })
  const drawn = useRef<readonly Soldier[]>([])
  useEffect(() => {
    if (!ready || !renderer.current) return
    const field = { content, lanes, fallen, clearers, kills }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const from = drawn.current
    const anew = begun.current.round !== round
    const struck = begun.current.kills !== kills && kills.length > 0
    begun.current = { round, kills }
    if (anew) played.current = undefined
    const was = played.current
    const near = !live && seconds != null && was && Math.abs(was.at - seconds) < SAME ? was.march : undefined
    const same = near && was?.fallen === fallen && was.clearers === clearers
    const held = same && was.kills === kills ? near : undefined
    // Whom the reader kills falls where the soldiers stand by now, and nobody of the others moves.
    const at = Math.max(seconds ?? 0, same ? was.at : 0)
    const rest = live || seconds == null ? undefined : (held ?? settled(marchTo(field, at, same ? near : undefined)))
    // The dead are not seen again once the clock goes on.
    if (rest && struck) played.current = { march: rest, at, fallen, clearers, kills }
    const goal = (rest ? soldiersOf(lanes, rest) : []).map((soldier) => (over ? { ...soldier, shotBy: null } : soldier))
    // A tower keeps its wounds when another one is broken beside it.
    const siege = rest ? besiegedOf(field, near ?? rest) : []
    const moves = !still && from.length > 0 && (live ? anew : goal.length > 0 && !held)
    const start = performance.now()
    const show = (now: number) => {
      let [there, besieged, time] = [goal, siege, seconds ?? 0]
      if (live) {
        time = live.now()
        const march = marchTo(field, time, played.current?.march)
        played.current = { march, at: time, fallen, clearers, kills }
        there = soldiersOf(lanes, march)
        besieged = besiegedOf(field, march)
        const down = besieged.flatMap(({ tower, left }) => (left > 0 ? [] : [tower]))
        if (down.length) onFall(down, time)
      }
      const share = (now - start) / SHIFT
      drawn.current = moves && share < 1 ? between(from, there, eased(Math.max(0, share))) : there
      put(drawn.current, time, besieged)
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
  }, [stage, renderer, ready, content, lanes, fallen, clearers, kills, round, seconds, live, over, onFall, put, redraw])
}
