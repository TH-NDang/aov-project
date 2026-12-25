import { useCallback, useMemo, useState } from "react"
import type { MapContent, Side } from "@aov/ui/lib/battle-map"
import { pressTower, waveLanes, type Clearers, type LaneTower, type WaveLane } from "@aov/ui/lib/map-waves"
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
  /** Whether a base is down: everybody stays where they were then. */
  over: boolean
  /** Hears which towers and bases the soldiers bring down, and when. */
  onFall: (towers: readonly LaneTower[], seconds: number) => void
}

/** A tower or a base that soldiers have brought down: at which time of the match, and whose base it was if one. */
interface Broken {
  at: number
  base: Side | null
}

/** What has been made of the lanes: the towers a reader has broken, those that soldiers have, and who clears the waves. */
export interface Made extends Pick<March, "fallen" | "clearers" | "round"> {
  broken: ReadonlyMap<string, Broken>
}

export const UNTOUCHED: Made = { fallen: new Set(), clearers: new Map(), broken: new Map(), round: 0 }

const brokenBy = ({ broken }: Made, seconds: number) => [...broken].filter(([, { at }]) => at <= seconds)
/** The towers down at a time of the match. What soldiers break later in it still stands. */
export const fallenBy = (made: Made, seconds: number): ReadonlySet<string> =>
  new Set([...made.fallen, ...brokenBy(made, seconds).flatMap(([ref, { base }]) => (base ? [] : [ref]))])
/** The base that is down at a time of the match, which ends it. */
export const lostBy = (made: Made, seconds: number) => brokenBy(made, seconds).find(([, { base }]) => base)?.[1] ?? null

/**
 * Breaks a standing tower or raises a fallen one at a time of the match. Soldiers walk on over a tower that breaks; one
 * that stands again has always stood, so nobody is left behind it. A match that was over goes on.
 */
export function pressed(made: Made, lanes: readonly WaveLane[], ref: string, seconds: number): Made {
  const now = fallenBy(made, seconds)
  const next = pressTower(lanes, now, ref)
  const broken = new Map(brokenBy(made, seconds).filter(([tower]) => next.has(tower)))
  const anew = now.has(ref) || lostBy(made, seconds)
  return {
    ...made,
    fallen: new Set([...next].filter((tower) => !broken.has(tower))),
    broken,
    round: made.round + (anew ? 1 : 0),
  }
}

/** Lets the heroes of a side clear the enemy's soldiers in some lanes, or nobody, from a time of the match on. */
export function cleared(made: Made, codes: readonly string[], side: Side | null, seconds: number): Made {
  const clearers = new Map(made.clearers)
  for (const code of codes) {
    if (side) clearers.set(code, side)
    else clearers.delete(code)
  }
  const broken = new Map(brokenBy(made, seconds).filter(([, { base }]) => !base))
  return { ...made, clearers, broken, round: made.round + (lostBy(made, seconds) ? 1 : 0) }
}

/** Notes what soldiers have brought down. The clock may have been set back since, so nothing is known of later times. */
export function brought(made: Made, towers: readonly LaneTower[], seconds: number): Made {
  const known = new Map(brokenBy(made, seconds))
  const news = towers.filter(({ ref }) => !known.has(ref) && !made.fallen.has(ref))
  if (!news.length) return made
  for (const { ref, side, object } of news) known.set(ref, { at: seconds, base: object.glyph === "BASE" ? side : null })
  return { ...made, broken: known }
}

/** The lanes and what has been made of them, whatever the time of the match is. */
export function useLanes(content: MapContent) {
  const lanes = useMemo(() => waveLanes(content), [content])
  const [made, setMade] = useState(UNTOUCHED)
  const onFall = useCallback(
    (towers: readonly LaneTower[], seconds: number) => setMade((now) => brought(now, towers, Math.floor(seconds))),
    [],
  )
  /** Whether the reader has done something to them. */
  const touched = made.fallen.size > 0 || made.clearers.size > 0
  return { lanes, made, setMade, onFall, touched }
}

/** The lanes at a time of the match. */
export function useBattle({ lanes, made, setMade, onFall, touched }: ReturnType<typeof useLanes>, seconds: number) {
  // The time says something only when it passes the end of a tower, so what follows from the towers stays until then.
  const last = Math.max(-1, ...brokenBy(made, seconds).map(([, { at }]) => at))
  const fallen = useMemo(() => fallenBy(made, last), [made, last])
  const { clearers, round } = made
  return {
    lanes,
    fallen,
    clearers,
    round,
    onFall,
    /** The side that has lost its base, and when. */
    lost: lostBy(made, last),
    /** Whether the lanes are not as a match begins. */
    changed: touched || fallen.size > 0,
    press: (ref: string) => setMade((now) => pressed(now, lanes, ref, seconds)),
    /** Raises every tower, lets nobody clear the waves and begins them anew. */
    reset: () => setMade((now) => ({ ...UNTOUCHED, round: now.round + 1 })),
    clear: (codes: readonly string[], side: Side | null) => setMade((now) => cleared(now, codes, side, seconds)),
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
