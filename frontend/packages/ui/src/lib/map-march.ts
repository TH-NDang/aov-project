// The soldiers of a battlefield map on their way. Each walks down its lane until an enemy or a tower is in reach, fights
// there and falls there, and who is left walks on into the next wave. So where the sides meet follows from who won the
// last fight and when, as in a match. Speeds and times are read from tournament broadcasts and training mode, 23 and
// 24/12/2026. No React and no DOM.

import { alongPath, type MapContent, type MapPoint, type Side } from "./battle-map.ts"
import { blowOf, clearedOf, reachOf, shotOn } from "./map-strength.ts"
import {
  departures,
  farthest,
  guardOf,
  MUSTER,
  walked,
  waveOf,
  type Clearers,
  type LaneTower,
  type WaveLane,
} from "./map-waves.ts"

/** The lanes as a reader has made them. */
export interface Battlefield {
  content: Pick<MapContent, "objects">
  lanes: readonly WaveLane[]
  fallen: ReadonlySet<string>
  clearers: Clearers
}

export interface Soldier {
  /** Names it from one moment to the next. */
  id: string
  code: string
  side: Side
  x: number
  y: number
  /** Which way it looks, in degrees from facing the reader, as the figures of the model are turned. */
  turn: number
  /** How much of it is there, from 0 to 1: it comes out of its base and falls in the fight. */
  shown: number
  /** How much of its life it still has, from 0 to 1. */
  left: number
  /** How far it has walked, for its steps, and whether it stands and fights. */
  stride: number
  fighting: boolean
  /** The tower or the base that shoots at it. */
  shotBy: LaneTower | null
}

/** The seconds between two blows of a soldier, of whatever kind, and between two shots of a tower or a base. */
const BLOWS = 1.6
const SHOTS = 1

/** How far one soldier walks behind another, in seconds, and how near two of a side come to each other. */
const BEHIND = 1.1
const ROOM = 1.5
/** How far they make way for each other beside the middle of the lane, and how fast, in percent of the map. */
const BESIDE = 2.4
const ASIDE = 1.5
/** How far a foe may get from a soldier who already fights it before that one looks for another. */
const HELD = 0.6
/** What is too little to tell two places apart: who walks up to a foe goes this much into its reach. */
const NUDGE = 0.01

/** How far from the front heroes who clear a lane still reach its soldiers, in percent of the map. */
const AROUND = 9
/** How long a soldier takes to fall, in seconds. */
const FALLS = 1.2

/** The longest step of the reckoning, in seconds, and how many waves back it begins: older ones have long met. */
const STEP = 0.25
const BACK = 5

interface Walker {
  id: string
  code: string
  /** How far it has come from its own base, in percent of the map; below 0 it still waits inside. */
  at: number
  /** How far beside the middle of the lane it goes. */
  aside: number
  /** How much of its life it still has, from 0 to 1. */
  left: number
  /** How long ago it fell. */
  fell: number
  fighting: boolean
  /** The enemy soldier it fights, and the seconds to its next blow. */
  foe: string | null
  wait: number
  /** Which part of the time between two blows passes before its first one, from 0 to 1: were it one for all, two waves
   *  would always fall together. */
  luck: number
  shotBy: LaneTower | null
}

/** Whom a tower shoots, and the seconds to its next shot. */
interface Aim {
  foe: string | null
  wait: number
}

interface LaneState {
  time: number
  BLUE: Walker[]
  RED: Walker[]
  /** What shoots at the soldiers of each side. */
  aims: Record<Side, Aim>
}

const SIDES: readonly Side[] = ["BLUE", "RED"]
const other = (side: Side): Side => (side === "BLUE" ? "RED" : "BLUE")
const lives = ({ left }: Walker) => left > 0
/** Whether it is on the lane, where others see it. */
const present = (walker: Walker) => lives(walker) && walker.at > 0

/** A number from 0 to 1 that is always the same for the same name, so that a match looks alike each time it is watched. */
function luckOf(name: string) {
  let hash = 2166136261
  for (const letter of name) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619)
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32
}

const nearestTo = (at: number, foes: readonly Walker[], length: number) =>
  foes.reduce<{ foe: Walker; off: number } | null>((best, foe) => {
    const off = Math.abs(length - foe.at - at)
    return best && best.off <= off ? best : { foe, off }
  }, null)

/** Which way a point lies from another, in degrees from the way across the map. */
const wayTo = (from: MapPoint, to: MapPoint) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI

/** Where a soldier stands on the map, and which way the lane leads it. */
function placeOf(lane: WaveLane, side: Side, { at, aside }: Walker) {
  const { path } = lane.lane
  const share = (side === "BLUE" ? at : lane.length - at) / lane.length
  const here = alongPath(path, share)
  const way = wayTo(here, alongPath(path, share + (side === "BLUE" ? 0.004 : -0.004)))
  const across = ((way + 90) * Math.PI) / 180
  return { x: here.x + Math.cos(across) * aside, y: here.y + Math.sin(across) * aside, way }
}

/** Whether a soldier stands within the ring that a tower or a base shoots in. */
function inRing(lane: WaveLane, side: Side, walker: Walker, { x, y, reach }: LaneTower) {
  const place = placeOf(lane, side, walker)
  return Math.hypot(place.x - x, place.y - y) <= reach
}

/** Keeps the soldiers of a side from standing in one another, and brings those with room back to the middle. */
function makeRoom(walkers: readonly Walker[], by: number) {
  const far = ASIDE * by
  for (const walker of walkers) {
    const others = walkers.filter((beside) => beside !== walker && Math.abs(walker.at - beside.at) < ROOM)
    let push = 0
    for (const beside of others) {
      const across = walker.aside - beside.aside
      const lacks = ROOM - Math.hypot(walker.at - beside.at, across)
      if (lacks > 0) push += lacks * (Math.sign(across) || (walker.luck > beside.luck ? 1 : -1))
    }
    if (push) walker.aside = Math.max(-BESIDE, Math.min(BESIDE, walker.aside + Math.max(-far, Math.min(far, push))))
    else if (!walker.fighting) {
      const home = walker.aside - Math.sign(walker.aside) * Math.min(Math.abs(walker.aside), far)
      if (others.every((beside) => Math.hypot(walker.at - beside.at, home - beside.aside) >= ROOM)) walker.aside = home
    }
  }
}

/** Brings a lane forward by a short moment. All steps and blows of it fall at once, so neither side is ahead. */
function advance(state: LaneState, lane: WaveLane, field: Battlefield, by: number) {
  const pace = walked(lane, state.time, state.time + by)
  const clearer = field.clearers.get(lane.lane.code)
  const there = { BLUE: state.BLUE.filter(present), RED: state.RED.filter(present) }
  const front = (side: Side) => Math.max(0, ...there[side].map(({ at }) => at))
  const apart = lane.length - front("BLUE") - front("RED")
  // Heroes who clear a lane stay out of the ring of the tower ahead of them.
  const guarded = (walker: Walker, side: Side) => {
    const guard = guardOf(lane, side, field.fallen)
    return !!guard && inRing(lane, side, walker, guard)
  }
  const standing = new Set([...there.BLUE, ...there.RED].filter(({ foe }) => foe != null))
  const steps: [Walker, number][] = []
  const hurt: [Walker, number][] = []
  for (const side of SIDES) {
    const enemy = other(side)
    const goal = farthest(lane, side, field.fallen)
    const wall = side === "BLUE" ? goal : lane.length - goal
    for (const walker of state[side]) {
      walker.shotBy = null
      if (!lives(walker)) {
        walker.fell += by
        continue
      }
      const reach = reachOf(walker.code)
      const kept = there[enemy].find(({ id }) => id === walker.foe)
      let free = wall - reach - walker.at
      let foe = kept && Math.abs(lane.length - kept.at - walker.at) <= reach + HELD ? kept : null
      if (!foe && walker.at > 0) {
        const near = nearestTo(walker.at, there[enemy], lane.length)
        if (near && near.off <= reach) {
          foe = near.foe
          walker.wait = BLOWS * walker.luck
        } else if (near) free = Math.min(free, (near.off - reach) / (standing.has(near.foe) ? 1 : 2) + NUDGE)
      }
      walker.foe = foe?.id ?? null
      if (foe) {
        walker.wait -= by
        if (walker.wait <= 0) {
          hurt.push([foe, blowOf(walker.code, foe.code, lane, state.time)])
          walker.wait += BLOWS
        }
      } else steps.push([walker, Math.max(0, Math.min(pace, free))])
      walker.fighting = walker.at > 0 && (!!foe || walker.at >= wall - reach - NUDGE)
      if (clearer === enemy && apart < AROUND && walker.at > front(side) - AROUND && !guarded(walker, side))
        hurt.push([walker, clearedOf(walker.code, lane, state.time) * by])
    }
  }
  for (const [walker, step] of steps) walker.at += step
  for (const side of SIDES) {
    makeRoom(there[side], by)
    shoot(state, there[side], lane, side, field, by, hurt)
  }
  for (const [walker, blow] of hurt) walker.left -= blow
  for (const side of SIDES) state[side] = state[side].filter((walker) => lives(walker) || walker.fell < FALLS)
  state.time += by
}

/** Lets the enemy's front tower, or its base, shoot at the soldiers of a side who have come within its reach. */
function shoot(
  state: LaneState,
  walkers: readonly Walker[],
  lane: WaveLane,
  side: Side,
  field: Battlefield,
  by: number,
  hurt: [Walker, number][],
) {
  const aim = state.aims[side]
  const guard = guardOf(lane, other(side), field.fallen)
  const within = guard ? walkers.filter((walker) => inRing(lane, side, walker, guard)) : []
  const first = within.reduce<Walker | null>((best, walker) => (best && best.at >= walker.at ? best : walker), null)
  const target = within.find(({ id }) => id === aim.foe) ?? first
  aim.foe = target?.id ?? null
  aim.wait = target ? aim.wait - by : 0
  if (!target) return
  target.shotBy = guard
  if (aim.wait > 0) return
  hurt.push([target, shotOn(target.code, lane, state.time)])
  aim.wait += SHOTS
}

/** Lets the waves set out whose time has come since a moment. */
function muster(state: LaneState, lane: WaveLane, field: Battlefield, starts: readonly number[], since: number) {
  for (const start of starts) {
    if (start + MUSTER <= since || start + MUSTER > state.time) continue
    for (const side of SIDES)
      state[side].push(
        ...waveOf(field.lanes, lane, side, start, field.fallen)
          .flatMap(({ code, count }) => Array.from({ length: count }, () => code))
          .map((code, index) => ({
            id: `${lane.lane.code}.${side}.${start}.${index}`,
            code,
            at: walked(lane, start + MUSTER, state.time) - index * walked(lane, start, start + BEHIND),
            aside: 0,
            left: 1,
            fell: 0,
            fighting: false,
            foe: null,
            wait: 0,
            luck: luckOf(`${lane.lane.code}.${side}.${start}.${index}`),
            shotBy: null,
          })),
      )
  }
}

/** The lanes at a time of the match, as far as they have been reckoned. */
export type Reckoned = ReadonlyMap<string, LaneState>

const copy = (state: LaneState): LaneState => ({
  time: state.time,
  BLUE: state.BLUE.map((walker) => ({ ...walker })),
  RED: state.RED.map((walker) => ({ ...walker })),
  aims: { BLUE: { ...state.aims.BLUE }, RED: { ...state.aims.RED } },
})

const empty = (time: number): LaneState => ({
  time,
  BLUE: [],
  RED: [],
  aims: { BLUE: { foe: null, wait: 0 }, RED: { foe: null, wait: 0 } },
})

/**
 * The lanes at a time of the match. From an earlier moment on it goes on, with whatever towers stand now; without one,
 * it begins some waves back as if the lanes had always been this way.
 */
export function marchTo(field: Battlefield, seconds: number, from?: Reckoned): Reckoned {
  const starts = departures(field.content, seconds, BACK).reverse()
  return new Map(
    field.lanes.map((lane) => {
      const known = from?.get(lane.lane.code)
      const near = known && known.time <= seconds && known.time >= (starts[0] ?? 0)
      const state: LaneState = near ? copy(known) : empty(starts[0] ?? seconds)
      while (state.time < seconds) {
        const since = state.time
        advance(state, lane, field, Math.min(STEP, seconds - state.time))
        muster(state, lane, field, starts, since)
      }
      return [lane.lane.code, state]
    }),
  )
}

/** The soldiers of a march in their places on the map; one that fights looks at its foe. */
export const soldiersOf = (lanes: readonly WaveLane[], march: Reckoned): Soldier[] =>
  lanes.flatMap((lane) => {
    const state = march.get(lane.lane.code)
    return SIDES.flatMap((side) =>
      (state?.[side] ?? []).flatMap((walker): Soldier[] => {
        const { id, code, at, fell, fighting, shotBy } = walker
        const shown = Math.min(1, Math.max(0, at) / 1.5, 1 - fell / FALLS)
        if (shown <= 0) return []
        const { x, y, way } = placeOf(lane, side, walker)
        const foe = walker.foe && state?.[other(side)].find((enemy) => enemy.id === walker.foe)
        return [
          {
            id,
            code,
            side,
            x,
            y,
            turn: (foe ? wayTo({ x, y }, placeOf(lane, other(side), foe)) : way) - 90,
            shown,
            left: Math.max(0, walker.left),
            stride: at,
            fighting: fighting && fell === 0,
            shotBy: lives(walker) ? shotBy : null,
          },
        ]
      }),
    )
  })

/**
 * How far the foremost soldier of each side of a lane has come in a march, in percent of the map from the blue end, or
 * null without one, whether the two sides fight each other, and what shoots at the soldiers of each.
 */
export function foremost(march: Reckoned, lane: WaveLane) {
  const state = march.get(lane.lane.code)
  const far = (side: Side) => {
    const there = state?.[side].filter(present) ?? []
    return there.length ? Math.max(...there.map(({ at }) => at)) : null
  }
  const shot = (side: Side) => state?.[side].find(({ shotBy }) => shotBy)?.shotBy ?? null
  const red = far("RED")
  return {
    BLUE: far("BLUE"),
    RED: red == null ? null : lane.length - red,
    fight: SIDES.some((side) => state?.[side].some((walker) => present(walker) && walker.foe != null)),
    shot: { BLUE: shot("BLUE"), RED: shot("RED") },
  }
}

/** Every soldier on the map at a time of the match, with nothing reckoned before. */
export const soldiersAt = (field: Battlefield, seconds: number) => soldiersOf(field.lanes, marchTo(field, seconds))
