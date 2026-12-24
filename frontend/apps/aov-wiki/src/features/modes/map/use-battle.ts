import { useMemo, useState } from "react"
import type { MapContent } from "@aov/ui/lib/battle-map"
import { lanesLost, pressTower, waveLanes, type WaveLane } from "@aov/ui/lib/map-waves"
import type { MatchClock } from "./use-match-clock"

/** The soldiers the board draws: whose lanes they walk, which towers have fallen, and when. */
export interface March {
  content: MapContent
  lanes: readonly WaveLane[]
  fallen: ReadonlySet<string>
  /** The time of the match while the clock rests, or null for no soldiers. */
  seconds: number | null
  /** The running clock, to walk by. */
  live: Pick<MatchClock, "now" | "speed"> | null
}

/** The towers a reader has broken on the map, by hand or lane by lane. */
export function useBattle(content: MapContent) {
  const lanes = useMemo(() => waveLanes(content), [content])
  const [fallen, setFallen] = useState<ReadonlySet<string>>(() => new Set())
  return {
    lanes,
    fallen,
    /** Breaks a standing tower or raises a fallen one. */
    press: (ref: string) => setFallen((now) => pressTower(lanes, now, ref)),
    /** Breaks every tower of the red side in so many lanes, the middle one last, and raises all others. */
    open: (count: number) => setFallen(lanesLost(lanes, "RED", count)),
  }
}

export type Battle = ReturnType<typeof useBattle>

/** The start of the waves with a cannon, and a moment when the first of them fight, for a map that does not move. */
const CANNONS = 480
const CANNONS_MEET = 504

/**
 * The towers with the match running around them: the first one to fall while the board shows no time of the match starts
 * the clock, so what changes on the lanes is seen at once.
 */
export function playedBy(battle: Battle, clock: MatchClock, timed: boolean): Battle {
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
      if (!battle.fallen.has(ref)) start()
      battle.press(ref)
    },
    open: (count) => {
      if (count) start()
      battle.open(count)
    },
  }
}
