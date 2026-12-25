import { useCallback, useMemo, useState } from "react"
import type { MapContent, Side } from "@aov/ui/lib/battle-map"
import type { Kill } from "@aov/ui/lib/map-march"
import { pressTower, waveLanes, type Clearers, type LaneTower, type WaveLane } from "@aov/ui/lib/map-waves"
import type { MatchClock } from "./use-match-clock"

/** The soldiers the board draws: whose lanes they walk, which towers have fallen, who kills them, and when. */
export interface March {
  content: MapContent
  lanes: readonly WaveLane[]
  fallen: ReadonlySet<string>
  clearers: Clearers
  kills: readonly Kill[]
  /** Goes up whenever the soldiers begin anew, however far they have come. */
  round: number
  /** The time of the match while the clock rests, or null for no soldiers. */
  seconds: number | null
  /** The running clock, to walk by. */
  live: Pick<MatchClock, "now"> | null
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

/** What has been made of the lanes: the towers a reader has broken, those that soldiers have, and who was killed. */
export interface Made extends Pick<March, "fallen" | "clearers" | "kills" | "round"> {
  broken: ReadonlyMap<string, Broken>
}

export const UNTOUCHED: Made = { fallen: new Set(), clearers: new Map(), kills: [], broken: new Map(), round: 0 }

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

/** What was made of the lanes as a time of the match knows it, for a change then: a match that was over goes on. */
function goingOn(made: Made, seconds: number): Made {
  return {
    ...made,
    broken: new Map(brokenBy(made, seconds).filter(([, { base }]) => !base)),
    kills: made.kills.filter(({ at }) => at < seconds + 1),
    round: made.round + (lostBy(made, seconds) ? 1 : 0),
  }
}

/** Has every wave of a side of a lane killed from a time of the match on, or none, by the heroes of the other side. */
export function cleared(made: Made, code: string, side: Side | null, seconds: number): Made {
  const clearers = new Map(made.clearers)
  if (side) clearers.set(code, side === "RED" ? "BLUE" : "RED")
  else clearers.delete(code)
  return { ...goingOn(made, seconds), clearers }
}

/** Kills a group of soldiers once. */
export function killed(made: Made, kill: Kill): Made {
  const now = goingOn(made, kill.at)
  return { ...now, kills: [...now.kills, kill] }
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
  const touched = made.fallen.size > 0 || made.clearers.size > 0 || made.kills.length > 0
  return { lanes, made, setMade, onFall, touched }
}

/** The lanes at a time of the match. */
export function useBattle({ lanes, made, setMade, onFall, touched }: ReturnType<typeof useLanes>, seconds: number) {
  // The time says something only when it passes the end of a tower, so what follows from the towers stays until then.
  const last = Math.max(-1, ...brokenBy(made, seconds).map(([, { at }]) => at))
  const fallen = useMemo(() => fallenBy(made, last), [made, last])
  const { clearers, kills, round } = made
  return {
    lanes,
    fallen,
    clearers,
    kills,
    round,
    onFall,
    /** The side that has lost its base, and when. */
    lost: lostBy(made, last),
    /** Whether the lanes are not as a match begins. */
    changed: touched || fallen.size > 0,
    press: (ref: string) => setMade((now) => pressed(now, lanes, ref, seconds)),
    /** Raises every tower, lets nobody be killed and begins the waves anew. */
    reset: () => setMade((now) => ({ ...UNTOUCHED, round: now.round + 1 })),
    clear: (code: string, side: Side | null) => setMade((now) => cleared(now, code, side, seconds)),
    kill: (kill: Kill) => setMade((now) => killed(now, kill)),
  }
}

export type Battle = ReturnType<typeof useBattle>

/** A time with soldiers on every lane, for a map that shows everything at once and no time in particular. */
export const SAMPLE = 70

/** The start of the waves with a cannon, and a moment when the first of them fight. */
const CANNONS = 480
const CANNONS_MEET = 506

/**
 * The lanes with the match running around them: the first change while the board shows no time of the match starts the
 * clock, so what comes of it is seen at once. `onChange` hears of every change.
 */
export function playedBy(
  battle: Battle,
  clock: MatchClock,
  /** The time of the match the board shows, if any, and whether the soldiers walk by the running clock. */
  { time, live }: { time: number | null; live: boolean },
  onChange: () => void,
) {
  const start = (from: number, still = from) => {
    if (time != null) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return clock.seek(still)
    clock.seek(from)
    clock.toggle()
  }
  return {
    ...battle,
    press: (ref: string) => {
      onChange()
      if (!battle.fallen.has(ref)) start(CANNONS, CANNONS_MEET)
      battle.press(ref)
    },
    clear: (code: string, side: Side | null) => {
      onChange()
      if (side) start(SAMPLE)
      battle.clear(code, side)
    },
    /** Kills the group around a soldier the reader has pressed, at the moment they see. */
    kill: (soldier: Omit<Kill, "at">) => {
      onChange()
      start(SAMPLE)
      battle.kill({ ...soldier, at: live ? clock.now() : (time ?? SAMPLE) })
    },
  }
}

export type PlayedBattle = ReturnType<typeof playedBy>
