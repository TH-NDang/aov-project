// The way a big monster walks a battlefield map up and down, with the gates it leaps through, and where on it the monster
// is at a time. No React and no DOM.

import { alongPath, type MapPatrol, type MapPoint } from "./battle-map.ts"
import { lengthOf } from "./map-waves.ts"

export interface Leap {
  from: MapPoint
  to: MapPoint
}

/** The way of a monster as it goes: on foot along the stretches, from one to the next by a leap. */
export interface PatrolWay {
  /** Where it comes out, once and for all; null when it sets out on foot. */
  rift: MapPoint | null
  stretches: MapPoint[][]
  /** The leaps out of the rift and between two stretches, in order. */
  leaps: Leap[]
}

/** A line without its corners: a curve through the same points, as a denser line. */
function rounded(line: readonly MapPoint[], steps = 8): MapPoint[] {
  const at = (index: number) => line[Math.max(0, Math.min(line.length - 1, index))]!
  const curve = (key: "x" | "y", index: number, t: number) => {
    const [a, b, c, d] = [at(index - 1)[key], at(index)[key], at(index + 1)[key], at(index + 2)[key]]
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  }
  const points = line.slice(1).flatMap((_, index) =>
    Array.from({ length: steps }, (_, step) => ({
      x: curve("x", index, step / steps),
      y: curve("y", index, step / steps),
    })),
  )
  return [...points, at(line.length - 1)]
}

/** The way of a patrol; null when none of it is walked. A first step it only leaps from is its rift. */
export function wayOf({ path }: Pick<MapPatrol, "path">): PatrolWay | null {
  const parts: MapPoint[][] = []
  for (const { x, y, leap } of path) {
    if (leap || !parts.length) parts.push([])
    parts.at(-1)!.push({ x, y })
  }
  const leaps = parts.slice(1).map((part, index) => ({ from: parts[index]!.at(-1)!, to: part[0]! }))
  const stretches = parts.filter((part) => part.length > 1).map((part) => rounded(part))
  return stretches.length ? { rift: parts[0]!.length === 1 ? parts[0]![0]! : null, stretches, leaps } : null
}

/** How a monster gets along: map units a second on foot, seconds for a leap, to come out of its rift and to turn round. */
export interface Pace {
  walk: number
  leap: number
  rise: number
  turn: number
}

/** As in the game: 70 to 84 seconds there and back, two of them in each gate, three from the rift opening to it. */
export const REAL_PACE: Pace = { walk: 1.7, leap: 2, rise: 3, turn: 1 }
/** For a map that shows no time of the match: the whole way in half a minute, each leap long enough to follow. */
export const SHOW_PACE: Pace = { walk: 5.5, leap: 1.3, rise: 1.2, turn: 0.4 }
/** Between the end of one such showing and the next, in seconds. */
const PAUSE = 1

/** Where a monster on patrol is. */
export interface Stride extends MapPoint {
  /** Which way it looks, in degrees from facing the reader. */
  turn: number
  /** How much of it is there, from 0 to 1: a gate swallows it. */
  shown: number
  /** It is coming out of its rift. */
  rises: boolean
  /** The leap it makes and how far it is in it, from 0 to 1. */
  leap: (Leap & { share: number }) | null
  /** Counts up while it is out of sight, for a map that lets the monsters of a random group take turns. */
  turns: number
}

type Leg = { seconds: number } & (
  | ({ kind: "rise" } & MapPoint)
  | ({ kind: "turn"; from: number } & MapPoint)
  | { kind: "walk"; line: MapPoint[] }
  | ({ kind: "leap" } & Leap)
)

/** How far before and behind a place its direction is read, as a share of the line. */
const LOOK = 0.02
/** The part of a leap at each of its ends in which the monster goes and comes. */
const FADE = 0.25

function heading(from: MapPoint, to: MapPoint) {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI - 90
}

function strideOf(leg: Leg, share: number): Omit<Stride, "turns"> {
  const onFoot = { shown: 1, rises: false, leap: null }
  if (leg.kind === "rise") return { ...onFoot, x: leg.x, y: leg.y, turn: -45, shown: share, rises: true }
  if (leg.kind === "turn") return { ...onFoot, x: leg.x, y: leg.y, turn: leg.from + 180 * share }
  if (leg.kind === "walk") {
    const [behind, ahead] = [
      alongPath(leg.line, Math.max(0, share - LOOK)),
      alongPath(leg.line, Math.min(1, share + LOOK)),
    ]
    return { ...alongPath(leg.line, share), turn: heading(behind, ahead), ...onFoot }
  }
  const { from, to } = leg
  const near = share < 0.5 ? from : to
  const shown = Math.max(0, 1 - share / FADE, 1 - (1 - share) / FADE)
  return { ...near, turn: heading(from, to), shown, rises: false, leap: { from, to, share } }
}

/** The legs out of the rift, and those of one round: to the far end and back. */
function legsOf({ rift, stretches, leaps }: PatrolWay, pace: Pace) {
  const between = rift ? leaps.slice(1) : leaps
  const walk = (line: MapPoint[]): Leg => ({ kind: "walk", line, seconds: lengthOf(line) / pace.walk })
  const leap = ({ from, to }: Leap): Leg => ({ kind: "leap", from, to, seconds: pace.leap })
  const legs = (lines: MapPoint[][], over: Leap[]): Leg[] => {
    const end = strideOf(walk(lines.at(-1)!), 1)
    const turn: Leg = { kind: "turn", x: end.x, y: end.y, from: end.turn, seconds: pace.turn }
    return [...lines.flatMap((line, index) => [walk(line), ...over.slice(index, index + 1).map(leap)]), turn]
  }
  const there = legs(stretches, between)
  const back = legs(
    [...stretches].reverse().map((line) => [...line].reverse()),
    [...between].reverse().map(({ from, to }) => ({ from: to, to: from })),
  )
  const out: Leg[] = rift ? [{ kind: "rise", ...rift, seconds: pace.rise }, leap(leaps[0]!)] : []
  return { out, round: [...there, ...back] }
}

const lasting = (legs: readonly Leg[]) => legs.reduce((sum, { seconds }) => sum + seconds, 0)

/**
 * Where a monster is so many seconds after it set out. It walks up and down without end; `again` has it go back into
 * nothing after each round and come out of its rift anew, so the map tells its whole way over and over.
 */
export function strideAt(way: PatrolWay, seconds: number, pace: Pace, again = false): Stride {
  const { out, round } = legsOf(way, pace)
  const [start, loop] = [lasting(out), lasting(round)]
  const whole = start + loop + PAUSE
  const told = again ? Math.floor(seconds / whole) : 0
  let left = Math.max(0, again ? seconds - told * whole : seconds)
  // Without a rift to come out of anew it changes in the middle of the first leap of a round.
  const first = round.findIndex(({ kind }) => kind === "leap")
  const hidden = start + lasting(round.slice(0, first)) + pace.leap / 2
  const turns = again || first < 0 ? told : Math.max(0, Math.floor((left - hidden) / loop) + 1)
  if (again && left > start + loop) {
    const end = strideOf(round.at(-1)!, 1)
    return { ...end, shown: Math.max(0, 1 - (left - start - loop) / PAUSE), turns }
  }
  if (left > start) left = start + ((left - start) % loop)
  const legs = [...out, ...round]
  for (const leg of legs) {
    if (left <= leg.seconds) return { ...strideOf(leg, left / leg.seconds), turns }
    left -= leg.seconds
  }
  return { ...strideOf(legs.at(-1)!, 1), turns }
}
