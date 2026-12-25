// The soldiers of a battlefield map on their way. Each walks down its lane until an enemy or a tower is in reach, fights
// there and falls there, and who is left walks on into the next wave. So where the sides meet follows from who won the
// last fight and when, as in a match. Speeds and times are read from tournament broadcasts and training mode, 23 and
// 24/12/2026. No React and no DOM.

import { alongPath, type MapContent, type Side } from "./battle-map.ts"
import {
  CANNON,
  CROSSBOW,
  departures,
  farthest,
  GRAND,
  guardOf,
  MELEE,
  MUSTER,
  RANGED,
  SUPER,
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
  /** How far it has walked, for its steps, and whether it stands and fights. */
  stride: number
  fighting: boolean
  /** The tower or the base that shoots at it. */
  shotBy: LaneTower | null
}

/**
 * What each kind bears, what it deals in a second and how far it reaches, in percent of the map. Two even waves nobody
 * helps kill each other in some twenty seconds.
 */
const KINDS: Record<string, { bears: number; deals: number; reach: number }> = {
  [MELEE]: { bears: 1.5, deals: 0.085, reach: 0.9 },
  [RANGED]: { bears: 1, deals: 0.11, reach: 2.9 },
  [CROSSBOW]: { bears: 1.2, deals: 0.11, reach: 3.8 },
  [CANNON]: { bears: 1.6, deals: 0.13, reach: 3.8 },
  [SUPER]: { bears: 5, deals: 0.25, reach: 1.1 },
  [GRAND]: { bears: 8, deals: 0.36, reach: 1.1 },
}
const PLAIN = KINDS[MELEE]!

/** How far apart soldiers walk, and stand where they fight, in percent of the map. */
const GAP = 1.7
const CLOSE = 1.6
/** What heroes who clear a lane deal to every enemy soldier near the front, in a second: a wave falls in about 7. */
const HEROES = 0.2
const AROUND = 9
/** What a tower or a base deals in a second. It shoots one soldier at a time, the nearest. */
const TOWER = 0.42
/** How long a soldier takes to fall, in seconds. */
const FALLS = 1.2

/** The longest step of the reckoning, in seconds, and how many waves back it begins: older ones have long met. */
const STEP = 0.25
const BACK = 5

interface Walker {
  id: string
  code: string
  /** Where in its wave it stands, for its place beside the middle of the lane. */
  index: number
  /** How far it has come from its own base, in percent of the map; below 0 it still waits inside. */
  at: number
  left: number
  /** How long ago it fell. */
  fell: number
  fighting: boolean
  shotBy: LaneTower | null
}

interface LaneState {
  time: number
  /** The first of each side first. */
  BLUE: Walker[]
  RED: Walker[]
}

const SIDES: readonly Side[] = ["BLUE", "RED"]
const other = (side: Side): Side => (side === "BLUE" ? "RED" : "BLUE")
const lives = ({ left }: Walker) => left > 0
const kindOf = ({ code }: Walker) => KINDS[code] ?? PLAIN

/** Brings a lane forward by a moment too short for anybody to walk past an enemy. */
function advance(state: LaneState, lane: WaveLane, field: Battlefield, by: number) {
  const pace = walked(lane, state.time, state.time + by)
  const clearer = field.clearers.get(lane.lane.code)
  const front = { BLUE: state.BLUE.find(lives)?.at ?? 0, RED: state.RED.find(lives)?.at ?? 0 }
  const hurt: (() => void)[] = []
  for (const side of SIDES) {
    const enemy = other(side)
    const foe = state[enemy].find((walker) => lives(walker) && walker.at > 0)
    const goal = farthest(lane, side, field.fallen)
    const wall = side === "BLUE" ? goal : lane.length - goal
    const guard = guardOf(lane, enemy, field.fallen)
    const range = !guard ? Infinity : side === "BLUE" ? guard.covers[0] : lane.length - guard.covers[1]
    let before = Infinity
    let shot = false
    for (const walker of state[side]) {
      walker.shotBy = null
      if (!lives(walker)) {
        walker.fell += by
        continue
      }
      const { reach, deals } = kindOf(walker)
      const stop = Math.min(foe ? lane.length - front[enemy] : Infinity, wall) - reach
      // Whoever has come too near stays: nobody walks backwards.
      const next = Math.max(walker.at, Math.min(walker.at + pace, stop, before - CLOSE))
      walker.fighting = walker.at > 0 && next >= Math.min(stop, before - CLOSE) - 0.01
      if (foe && walker.at > 0 && next >= lane.length - front[enemy] - reach - 0.3)
        hurt.push(() => (foe.left -= deals * by))
      if (clearer === enemy && walker.at > front[side] - AROUND && lane.length - front[enemy] - front[side] < AROUND)
        hurt.push(() => (walker.left -= HEROES * by))
      if (!shot && next > range) {
        shot = true
        walker.shotBy = guard
        hurt.push(() => (walker.left -= TOWER * by))
      }
      walker.at = next
      before = next
    }
  }
  for (const blow of hurt) blow()
  for (const side of SIDES) state[side] = state[side].filter((walker) => lives(walker) || walker.fell < FALLS)
  state.time += by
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
            index,
            at: walked(lane, start + MUSTER, state.time) - index * GAP,
            left: (KINDS[code] ?? PLAIN).bears,
            fell: 0,
            fighting: false,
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
      const state: LaneState = near ? copy(known) : { time: starts[0] ?? seconds, BLUE: [], RED: [] }
      while (state.time < seconds) {
        const since = state.time
        advance(state, lane, field, Math.min(STEP, seconds - state.time))
        muster(state, lane, field, starts, since)
      }
      return [lane.lane.code, state]
    }),
  )
}

/** The soldiers of a march in their places on the map. */
export const soldiersOf = (lanes: readonly WaveLane[], march: Reckoned): Soldier[] =>
  lanes.flatMap((lane) => {
    const { path } = lane.lane
    const state = march.get(lane.lane.code)
    return SIDES.flatMap((side) =>
      (state?.[side] ?? []).flatMap((walker): Soldier[] => {
        const { id, code, index, at, fell, fighting, shotBy } = walker
        const shown = Math.min(1, Math.max(0, at) / 1.5, 1 - fell / FALLS)
        if (shown <= 0) return []
        const share = (side === "BLUE" ? at : lane.length - at) / lane.length
        const [here, next] = [alongPath(path, share), alongPath(path, share + (side === "BLUE" ? 0.004 : -0.004))]
        const turn = (Math.atan2(next.y - here.y, next.x - here.x) * 180) / Math.PI
        // Two abreast, so the ones behind are seen past the ones before.
        const aside = ((index % 2) - 0.5) * 0.9
        const across = ((turn + 90) * Math.PI) / 180
        return [
          {
            id,
            code,
            side,
            x: here.x + Math.cos(across) * aside,
            y: here.y + Math.sin(across) * aside,
            turn: turn - 90,
            shown,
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
 * null without one, and what shoots at the soldiers of each.
 */
export function foremost(march: Reckoned, lane: WaveLane) {
  const state = march.get(lane.lane.code)
  const far = (side: Side) => state?.[side].find((walker) => lives(walker) && walker.at > 0)?.at ?? null
  const shot = (side: Side) => state?.[side].find(({ shotBy }) => shotBy)?.shotBy ?? null
  const red = far("RED")
  return {
    BLUE: far("BLUE"),
    RED: red == null ? null : lane.length - red,
    shot: { BLUE: shot("BLUE"), RED: shot("RED") },
  }
}

/** Every soldier on the map at a time of the match, with nothing reckoned before. */
export const soldiersAt = (field: Battlefield, seconds: number) => soldiersOf(field.lanes, marchTo(field, seconds))
