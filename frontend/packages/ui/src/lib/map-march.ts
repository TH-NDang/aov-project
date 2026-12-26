// The soldiers of a battlefield map on their way. Each walks down its lane until an enemy or a tower is in reach, fights
// there and falls there, and who is left walks on into the next wave. So where the sides meet follows from who won the
// last fight and when, as in a match. Speeds and times are read from tournament broadcasts and training mode, 23 and
// 24/12/2026. No React and no DOM.

import type { MapContent, Side } from "./battle-map.ts"
import { blowOf, clearedOf, reachOf, shotOn, wearOn } from "./map-strength.ts"
import { inRing, lives, luckOf, makeRoom, nearestTo, placeOf, present, wayTo, type Walker } from "./map-walker.ts"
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
  /** Whose heroes kill every wave of a lane. No reader asks for it; it is how a pushed lane is measured and tested. */
  clearers?: Clearers
  kills?: readonly Kill[]
}

/** The reader has the heroes of the other side kill a group of soldiers, once, at a time of the match. */
export interface Kill {
  lane: string
  /** Whose soldiers fall. */
  side: Side
  /** One of the group; once that one is dead, the group in front is meant. */
  id: string
  at: number
}

export interface Soldier {
  /** Names it from one moment to the next. */
  id: string
  /** The lane it walks. */
  lane: string
  code: string
  side: Side
  x: number
  y: number
  /** Which way it looks, in degrees from facing the reader, as the figures of the model are turned. */
  turn: number
  /** How much of it is there, from 0 to 1: it comes out of its base and falls in the fight. */
  shown: number
  /** How much of its life it still has, from 0 to 1, and how much it had a moment ago. */
  left: number
  had: number
  /** How far it has walked, for its steps, and whether it stands and fights. */
  stride: number
  fighting: boolean
  /** The tower or the base that shoots at it, and how much of the time to its next shot has passed, from 0 to 1. */
  shotBy: LaneTower | null
  loaded: number
}

/** A tower or a base in a siege, and how much of its life it still has and had a moment ago, from 0 to 1. */
export interface Besieged {
  tower: LaneTower
  left: number
  had: number
}

/** The seconds between two blows of a soldier, of whatever kind, and between two shots of a tower or a base. */
const BLOWS = 1.6
const SHOTS = 1
/** How long a shot is on its way, in seconds: who comes into a ring is not hit at once. */
const FLIES = 0.4

/** How far one soldier walks behind another, in seconds. */
const BEHIND = 1.1
/** How far a foe may get from a soldier who already fights it before that one looks for another. */
const HELD = 0.6
/** What is too little to tell two places apart: who walks up to a foe goes this much into its reach. */
const NUDGE = 0.01

/** How far from the front heroes who clear a lane still reach its soldiers, in percent of the map. */
const AROUND = 9
/** How far they reach into the ring of a tower without getting into it themselves. With this a pushed lane mostly loses
 *  a tower within half a minute to a minute and a half; the recordings of training mode have 30 to 48 seconds. */
const POKES = 2
/** How far behind each other two soldiers of a side still belong to one group, in percent of the map. */
const GROUP = 4
/** How long a soldier takes to fall, in seconds. */
const FALLS = 1.2
/** How soon what a blow has taken is forgotten, in seconds. */
const LINGERS = 0.8

/** The longest step of the reckoning, in seconds, and how many waves back it begins: older ones have long met. */
const STEP = 0.25
const BACK = 5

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
  /** What the soldiers of this lane have taken from the towers and the bases, by their place, in whole lives; and how
   *  much of that only a moment ago. */
  worn: Map<string, { all: number; lately: number }>
  /** What the reader has had killed in it so far. */
  killed: Set<Kill>
}

const SIDES: readonly Side[] = ["BLUE", "RED"]
const other = (side: Side): Side => (side === "BLUE" ? "RED" : "BLUE")

/** Brings a lane forward by a short moment. All steps and blows of it fall at once, so neither side is ahead. */
function advance(state: LaneState, lane: WaveLane, field: Battlefield, by: number) {
  const pace = walked(lane, state.time, state.time + by)
  const clearer = field.clearers?.get(lane.lane.code)
  const there = { BLUE: state.BLUE.filter(present), RED: state.RED.filter(present) }
  const front = (side: Side) => Math.max(0, ...there[side].map(({ at }) => at))
  const apart = lane.length - front("BLUE") - front("RED")
  // Heroes who clear a lane stay out of the ring of the tower ahead of them, so they reach only its edge.
  const guarded = (walker: Walker, side: Side) => {
    const guard = guardOf(lane, side, field.fallen)
    return !!guard && inRing(lane, side, walker, { ...guard, reach: guard.reach - POKES })
  }
  const standing = new Set([...there.BLUE, ...there.RED].filter(({ foe }) => foe != null))
  const kept = Math.exp(-by / LINGERS)
  for (const worn of state.worn.values()) worn.lately *= kept
  const steps: [Walker, number][] = []
  const hurt: [Walker, number][] = []
  for (const side of SIDES) {
    const enemy = other(side)
    const goal = farthest(lane, side, field.fallen)
    const wall = side === "BLUE" ? goal : lane.length - goal
    const target = guardOf(lane, enemy, field.fallen)
    for (const walker of state[side]) {
      walker.shotBy = null
      if (!lives(walker)) {
        walker.fell += by
        continue
      }
      const reach = reachOf(walker.code)
      const battered = walker.fighting && walker.foe == null
      const known = there[enemy].find(({ id }) => id === walker.foe)
      let free = wall - reach - walker.at
      let foe = known && Math.abs(lane.length - known.at - walker.at) <= reach + HELD ? known : null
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
      const batters = !foe && walker.at > 0 && walker.at >= wall - reach - NUDGE
      if (batters && target) {
        walker.wait = battered ? walker.wait - by : BLOWS * walker.luck
        if (walker.wait <= 0) {
          const blow = wearOn(walker.code, target, state.time)
          const { all, lately } = state.worn.get(target.ref) ?? { all: 0, lately: 0 }
          state.worn.set(target.ref, { all: all + blow, lately: lately + blow })
          walker.wait += BLOWS
        }
      }
      walker.fighting = !!foe || batters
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
  for (const walker of [...there.BLUE, ...there.RED]) walker.had = walker.left + (walker.had - walker.left) * kept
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
  aim.wait = target ? aim.wait - by : FLIES
  if (!target) return
  target.shotBy = guard
  if (aim.wait > 0) return
  hurt.push([target, shotOn(target.code, lane, state.time)])
  aim.wait += SHOTS
}

/** Takes the life of a whole group: those of a side who walk close behind each other, around the one that was meant. */
function strike(state: LaneState, { side, id }: Kill) {
  const own = state[side].filter(lives).sort((a, b) => b.at - a.at)
  const meant = Math.max(
    0,
    own.findIndex((walker) => walker.id === id),
  )
  const parted = (index: number) => own[index - 1]!.at - own[index]!.at > GROUP
  let [first, end] = [meant, meant + 1]
  while (first > 0 && !parted(first)) first--
  while (end < own.length && !parted(end)) end++
  for (const walker of own.slice(first, end)) walker.left = 0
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
            had: 1,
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
  worn: new Map([...state.worn].map(([ref, worn]) => [ref, { ...worn }])),
  killed: new Set(state.killed),
})

const empty = (time: number): LaneState => ({
  time,
  BLUE: [],
  RED: [],
  aims: { BLUE: { foe: null, wait: FLIES }, RED: { foe: null, wait: FLIES } },
  worn: new Map(),
  killed: new Set(),
})

/**
 * The lanes at a time of the match. From an earlier moment on it goes on, with whatever towers stand now; without one,
 * it begins some waves back as if the lanes had always been this way. The towers it finds standing then have lost only
 * what the last wave took from them.
 */
export function marchTo(field: Battlefield, seconds: number, from?: Reckoned): Reckoned {
  const starts = departures(field.content, seconds, BACK).reverse()
  return new Map(
    field.lanes.map((lane) => {
      const known = from?.get(lane.lane.code)
      const near = known && known.time <= seconds && known.time >= (starts[0] ?? 0)
      const state: LaneState = near ? copy(known) : empty(starts[0] ?? seconds)
      const kill = () => {
        for (const each of field.kills ?? []) {
          if (each.lane !== lane.lane.code || each.at > state.time || state.killed.has(each)) continue
          state.killed.add(each)
          strike(state, each)
        }
      }
      kill()
      while (state.time < seconds) {
        const since = state.time
        advance(state, lane, field, Math.min(STEP, seconds - state.time))
        muster(state, lane, field, starts, since)
        kill()
        if (!near && state.time <= starts.at(-1)!) state.worn.clear()
      }
      return [lane.lane.code, state]
    }),
  )
}

/** The march with nobody left who is about to fall, for a board at rest. */
export const settled = (march: Reckoned): Reckoned =>
  new Map(
    [...march].map(([code, state]) => [
      code,
      { ...copy(state), BLUE: state.BLUE.filter(lives), RED: state.RED.filter(lives) },
    ]),
  )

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
            lane: lane.lane.code,
            code,
            side,
            x,
            y,
            turn: (foe ? wayTo({ x, y }, placeOf(lane, other(side), foe)) : way) - 90,
            shown,
            left: Math.max(0, walker.left),
            had: walker.had,
            stride: at,
            fighting: fighting && fell === 0,
            shotBy: lives(walker) ? shotBy : null,
            loaded: 1 - (state?.aims[side].wait ?? 0) / SHOTS,
          },
        ]
      }),
    )
  })

/**
 * The towers and the bases still standing that soldiers have worn or that shoot at some, each once however many lanes
 * lead to it. One with nothing left is about to fall.
 */
export function besiegedOf({ lanes, fallen }: Pick<Battlefield, "lanes" | "fallen">, march: Reckoned): Besieged[] {
  const all = new Map<string, Besieged>()
  for (const lane of lanes) {
    const state = march.get(lane.lane.code)
    for (const side of SIDES)
      for (const tower of [...lane.towers[side], lane.bases[side]]) {
        if (!state || !tower || fallen.has(tower.ref)) continue
        const worn = state.worn.get(tower.ref)
        if (!worn && !state[other(side)].some(({ shotBy }) => shotBy?.ref === tower.ref)) continue
        const { left, had } = all.get(tower.ref) ?? { left: 1, had: 1 }
        const now = Math.max(0, left - (worn?.all ?? 0))
        // Of a base that several lanes wear, each adds what it took a moment ago.
        all.set(tower.ref, { tower, left: now, had: Math.min(1, now + (had - left) + (worn?.lately ?? 0)) })
      }
  }
  return [...all.values()]
}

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
