import { useMemo, useState } from "react"
import type { MapContent, Side } from "@aov/ui/lib/battle-map"
import { pressTower, waveLanes, type Clearers, type WaveLane } from "@aov/ui/lib/map-waves"
import type { MatchClock } from "./use-match-clock"

/** The soldiers the board draws: whose lanes they walk, which towers have fallen, who clears them, and when. */
export interface March {
  content: MapContent
  lanes: readonly WaveLane[]
  fallen: ReadonlySet<string>
  clearers: Clearers
  /** Goes up whenever the soldiers begin anew, however far they have come. */
  round: number
  /** The time of the match while the clock rests, or null for no soldiers. */
  seconds: number | null
  /** The running clock, to walk by. */
  live: Pick<MatchClock, "now" | "speed"> | null
}

/** What a reader has made of the lanes: the towers broken and the side that clears the waves. */
export type Made = Pick<March, "fallen" | "clearers" | "round">

export const UNTOUCHED: Made = { fallen: new Set(), clearers: new Map(), round: 0 }

/**
 * Breaks a standing tower or raises a fallen one. Soldiers walk on over a tower that breaks; one that stands again has
 * always stood, so nobody is left behind it.
 */
export const pressed = (made: Made, lanes: readonly WaveLane[], ref: string): Made => ({
  ...made,
  fallen: pressTower(lanes, made.fallen, ref),
  round: made.round + (made.fallen.has(ref) ? 1 : 0),
})

/** Lets the heroes of a side clear the enemy's soldiers in some lanes, or nobody. */
export function cleared(made: Made, codes: readonly string[], side: Side | null): Made {
  const clearers = new Map(made.clearers)
  for (const code of codes) {
    if (side) clearers.set(code, side)
    else clearers.delete(code)
  }
  return { ...made, clearers }
}

export function useBattle(content: MapContent) {
  const lanes = useMemo(() => waveLanes(content), [content])
  const [made, setMade] = useState(UNTOUCHED)
  const { fallen, clearers, round } = made
  return {
    lanes,
    fallen,
    clearers,
    round,
    /** Whether the lanes are not as a match begins. */
    changed: fallen.size > 0 || clearers.size > 0,
    press: (ref: string) => setMade((now) => pressed(now, lanes, ref)),
    /** Raises every tower, lets nobody clear the waves and begins them anew. */
    reset: () => setMade((now) => ({ ...UNTOUCHED, round: now.round + 1 })),
    clear: (codes: readonly string[], side: Side | null) => setMade((now) => cleared(now, codes, side)),
  }
}

export type Battle = ReturnType<typeof useBattle>

/** The start of the waves with a cannon, and a moment when the first of them fight. */
const CANNONS = 480
const CANNONS_MEET = 506

/**
 * The lanes with the match running around them: the first change while the board shows no time of the match starts the
 * clock, so what comes of it is seen at once. `onChange` hears of every change.
 */
export function playedBy(battle: Battle, clock: MatchClock, timed: boolean, onChange: () => void): Battle {
  const start = (from: number) => {
    if (timed) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return clock.seek(CANNONS_MEET)
    clock.seek(from)
    clock.setSpeed(5)
    clock.toggle()
  }
  return {
    ...battle,
    press: (ref) => {
      onChange()
      if (!battle.fallen.has(ref)) start(CANNONS)
      battle.press(ref)
    },
    clear: (codes, side) => {
      onChange()
      // A side that has pushed for a while is seen at the towers at once.
      if (side) start(CANNONS_MEET)
      battle.clear(codes, side)
    },
  }
}
