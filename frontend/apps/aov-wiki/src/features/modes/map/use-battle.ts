import { useMemo, useState } from "react"
import type { MapContent, Side } from "@aov/ui/lib/battle-map"
import { lanesLost, pressTower, waveLanes, type Clearers, type WaveLane } from "@aov/ui/lib/map-waves"
import type { MatchClock } from "./use-match-clock"

/** The soldiers the board draws: whose lanes they walk, which towers have fallen, who clears them, and when. */
export interface March {
  content: MapContent
  lanes: readonly WaveLane[]
  fallen: ReadonlySet<string>
  clearers: Clearers
  /** The time of the match while the clock rests, or null for no soldiers. */
  seconds: number | null
  /** The running clock, to walk by. */
  live: Pick<MatchClock, "now" | "speed"> | null
}

/** What a reader has made of the lanes: the towers broken, by hand or lane by lane, and the side that clears waves. */
export function useBattle(content: MapContent) {
  const lanes = useMemo(() => waveLanes(content), [content])
  const [fallen, setFallen] = useState<ReadonlySet<string>>(() => new Set())
  const [clearers, setClearers] = useState<Clearers>(() => new Map())
  return {
    lanes,
    fallen,
    clearers,
    /** Whether the lanes are not as a match begins. */
    changed: fallen.size > 0 || clearers.size > 0,
    /** Breaks a standing tower or raises a fallen one. */
    press: (ref: string) => setFallen((now) => pressTower(lanes, now, ref)),
    /** Breaks every tower of the red side in so many lanes, the middle one last, and raises all others. */
    open: (count: number) => setFallen(lanesLost(lanes, "RED", count)),
    /** Lets the heroes of a side clear the enemy's soldiers in some lanes, or nobody. */
    clear: (codes: readonly string[], side: Side | null) =>
      setClearers((now) => {
        const next = new Map(now)
        for (const code of codes) {
          if (side) next.set(code, side)
          else next.delete(code)
        }
        return next
      }),
  }
}

export type Battle = ReturnType<typeof useBattle>

/** The start of the waves with a cannon, and a moment when the first of them fight, for a map that does not move. */
const CANNONS = 480
const CANNONS_MEET = 504

/**
 * The lanes with the match running around them: the first change while the board shows no time of the match starts the
 * clock, so what comes of it is seen at once. `onChange` hears of every change.
 */
export function playedBy(battle: Battle, clock: MatchClock, timed: boolean, onChange: () => void): Battle {
  const start = () => {
    if (timed) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return clock.seek(CANNONS_MEET)
    clock.seek(CANNONS)
    clock.setSpeed(10)
    clock.toggle()
  }
  return {
    ...battle,
    press: (ref) => {
      onChange()
      if (!battle.fallen.has(ref)) start()
      battle.press(ref)
    },
    open: (count) => {
      onChange()
      if (count) start()
      battle.open(count)
    },
    clear: (codes, side) => {
      onChange()
      if (side) start()
      battle.clear(codes, side)
    },
  }
}
