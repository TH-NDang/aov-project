// The waves of soldiers of a battlefield map: who walks in them, how far they have come at a time of the match and where
// the two sides meet, by which towers still stand and who clears them. Everything follows from the time and those two
// alone, so a reader can drag the match back and forth. No React and no DOM.

import {
  alongPath,
  refOf,
  type MapContent,
  type MapLane,
  type MapObject,
  type MapPoint,
  type Side,
} from "./battle-map.ts"

/** What the map calls the soldiers. */
const MELEE = "linh-can-chien"
const RANGED = "linh-danh-xa"
const CROSSBOW = "no-cong-thanh"
const CANNON = "phao-cong-thanh"
const SUPER = "linh-sieu-cap"
const GRAND = "linh-sieu-cap-cuong-hoa"

/**
 * How long a wave takes from its base to the middle of its lane, from each time of the match on, in seconds. It is the
 * same for every lane, so the soldiers of the longer side lanes walk faster (measured in training mode, 23/12/2026; the
 * game's own text also names minute 4, when nothing changed).
 */
const HALF_WAY: readonly (readonly [from: number, seconds: number])[] = [
  [0, 20.3],
  [480, 18.3],
  [720, 16.8],
  [900, 15.7],
]

/** How long after its time a wave steps onto the lane, in seconds. */
const MUSTER = 2

/** How far apart the soldiers of a wave walk, and how near the front its first one stops, in percent of the map. */
const GAP = 1.7
const REACH = 0.9

/** How far off a lane its towers may stand, in percent of the map. */
const BESIDE = 5

export interface LaneTower {
  ref: string
  object: MapObject
  side: Side
  x: number
  y: number
  /** How far along the lane it stands, in percent of the map from the blue end. */
  at: number
}

/** A lane a wave walks, with its towers from the front one back to the base. */
export interface WaveLane {
  lane: MapLane
  length: number
  middle: boolean
  towers: Record<Side, LaneTower[]>
}

const SIDES: readonly Side[] = ["BLUE", "RED"]
const other = (side: Side): Side => (side === "BLUE" ? "RED" : "BLUE")

const lengthOf = (path: readonly MapPoint[]) =>
  path.slice(1).reduce((sum, point, index) => sum + Math.hypot(point.x - path[index]!.x, point.y - path[index]!.y), 0)

/** How far along a line its nearest point to a place lies, and how far off that is. */
function nearest(path: readonly MapPoint[], place: MapPoint) {
  let best = { off: Infinity, at: 0 }
  let walked = 0
  for (const [index, to] of path.slice(1).entries()) {
    const from = path[index]!
    const [dx, dy] = [to.x - from.x, to.y - from.y]
    const step = Math.hypot(dx, dy)
    if (!step) continue
    const share = Math.min(1, Math.max(0, ((place.x - from.x) * dx + (place.y - from.y) * dy) / step ** 2))
    const off = Math.hypot(from.x + dx * share - place.x, from.y + dy * share - place.y)
    if (off < best.off) best = { off, at: walked + step * share }
    walked += step
  }
  return best
}

/** The lanes that soldiers walk, from the blue base to the red one. */
export function waveLanes(content: Pick<MapContent, "lanes" | "objects">): WaveLane[] {
  const towers = content.objects
    .filter(({ glyph }) => glyph === "TOWER")
    .flatMap((object) => object.positions.map((spot) => ({ object, ...spot })))
  return content.lanes
    .filter(({ path }) => path.length > 1)
    .map((lane) => {
      const length = lengthOf(lane.path)
      const beside = towers.flatMap(({ object, x, y, side, key }): LaneTower[] => {
        const { off, at } = nearest(lane.path, { x, y })
        return side && off < BESIDE ? [{ ref: refOf(object.code, key), object, side, x, y, at }] : []
      })
      return {
        lane,
        length,
        middle: lane.glyph === "MID",
        towers: {
          BLUE: beside.filter(({ side }) => side === "BLUE").sort((a, b) => b.at - a.at),
          RED: beside.filter(({ side }) => side === "RED").sort((a, b) => a.at - b.at),
        },
      }
    })
}

/** Whether a reference names a tower of a lane, which can fall. */
export const isLaneTower = (lanes: readonly WaveLane[], ref: string) =>
  lanes.some(({ towers }) => SIDES.some((side) => towers[side].some((tower) => tower.ref === ref)))

/**
 * The fallen towers once a reader has pressed one: a standing tower falls with every tower before it, since the game
 * lets nobody past those, and a fallen one stands again with every tower behind it.
 */
export function pressTower(lanes: readonly WaveLane[], fallen: ReadonlySet<string>, ref: string): Set<string> {
  const next = new Set(fallen)
  for (const { towers } of lanes)
    for (const side of SIDES) {
      const at = towers[side].findIndex((tower) => tower.ref === ref)
      if (at < 0) continue
      if (fallen.has(ref)) for (const tower of towers[side].slice(at)) next.delete(tower.ref)
      else for (const tower of towers[side].slice(0, at + 1)) next.add(tower.ref)
    }
  return next
}

/** The fallen towers when a side has lost every tower of so many lanes, the middle lane last. */
export function lanesLost(lanes: readonly WaveLane[], side: Side, count: number): Set<string> {
  const order = [...lanes].sort((a, b) => Number(a.middle) - Number(b.middle))
  return new Set(order.slice(0, count).flatMap(({ towers }) => towers[side].map(({ ref }) => ref)))
}

/** Whether every tower of a side has fallen in a lane, which gives the other side its strongest soldiers there. */
export const opened = ({ towers }: WaveLane, side: Side, fallen: ReadonlySet<string>) =>
  towers[side].length > 0 && towers[side].every(({ ref }) => fallen.has(ref))

/** One kind of soldier in a wave, and how many of it. */
export interface Rank {
  code: string
  count: number
}

/**
 * The wave a side sends down a lane at a time of the match, the first to meet the enemy first. The strongest soldier
 * takes the place of the one that breaks towers.
 */
export function waveOf(
  lanes: readonly WaveLane[],
  lane: WaveLane,
  side: Side,
  seconds: number,
  fallen: ReadonlySet<string>,
): Rank[] {
  const late = seconds >= 240
  const ranks: Rank[] = [
    { code: MELEE, count: lane.middle && !late ? 2 : 1 },
    { code: RANGED, count: late ? 1 : 2 },
  ]
  if (opened(lane, other(side), fallen)) {
    const all = lanes.every((each) => opened(each, other(side), fallen))
    return [{ code: all && lane.middle ? GRAND : SUPER, count: 1 }, ...ranks]
  }
  if (late) ranks.push({ code: seconds >= 480 ? CANNON : CROSSBOW, count: 1 })
  return ranks
}

/**
 * The times waves set out up to a time of the match, the last first and no more than `most`: one after the other from
 * the first on, and closer together from the first of them that brings a crossbow.
 */
export function departures(content: Pick<MapContent, "objects">, seconds: number, most: number): number[] {
  const timing = (code: string) => content.objects.find((object) => object.code === code)
  const first = timing(MELEE)?.firstSpawn?.seconds ?? 10
  const early = timing(MELEE)?.respawn?.seconds ?? 33
  const often = timing(CROSSBOW)?.respawn?.seconds ?? 30
  const late = first + Math.ceil(((timing(CROSSBOW)?.firstSpawn?.seconds ?? 240) - first) / early) * early
  const times: number[] = []
  const every = (from: number, to: number, step: number) => {
    for (let at = from + Math.floor((to - from) / step) * step; at >= from && times.length < most; at -= step)
      times.push(at)
  }
  if (seconds >= late) every(late, seconds, often)
  every(first, Math.min(seconds, late - 0.001), early)
  return times
}

/** How long after a wave has set out it stands and fights in every lane, in seconds. */
const FIGHTS = 26

/** A time near this one at which every lane shows its fight, for a clock too fast to follow a wave by. */
export const steadyTime = (content: Pick<MapContent, "objects">, seconds: number) =>
  (departures(content, seconds, 1)[0] ?? 0) + FIGHTS

/** How far a wave walks between two times of the match, as a share of half its lane. */
export function walked(from: number, to: number) {
  return HALF_WAY.reduce((sum, [start, seconds], index) => {
    const end = HALF_WAY[index + 1]?.[0] ?? Infinity
    return sum + Math.max(0, Math.min(to, end) - Math.max(from, start)) / seconds
  }, 0)
}

/**
 * The side whose heroes kill the enemy's soldiers as soon as they come, by the code of the lane. Where nobody does, the
 * lane is not named.
 */
export type Clearers = ReadonlyMap<string, Side>
const NOBODY: Clearers = new Map()

/** How far before the end of its lane a base is reached, in percent of the map. */
const GATE = 3

/** Where the soldiers of a lane meet. */
export interface Front {
  /** In percent of the map from the blue end of the lane. */
  at: number
  /** The side that holds the other down, or null when neither does. */
  ahead: Side | null
  /** The tower they meet at, or null in the middle of the lane and at a base. */
  tower: LaneTower | null
}

/**
 * How far the soldiers of a side get when nothing meets them on the way: to the first tower that still stands, and to
 * the enemy's base once none does.
 */
export function farthest(lane: WaveLane, side: Side, fallen: ReadonlySet<string>): Front {
  const tower = lane.towers[other(side)].find(({ ref }) => !fallen.has(ref)) ?? null
  return { at: tower?.at ?? (side === "BLUE" ? lane.length - GATE : GATE), ahead: side, tower }
}

/**
 * Where the two sides meet in a lane. A wave whose enemies are cleared walks on until something stops it, so the next
 * ones meet there: the more towers have fallen, the further that is. Where nobody clears, even waves meet in the middle
 * and the strongest soldiers push up to where the last tower stood (seen in training mode, 23/12/2026).
 */
export function frontOf(lane: WaveLane, fallen: ReadonlySet<string>, clearers = NOBODY): Front {
  const clearer = clearers.get(lane.lane.code)
  if (clearer) return farthest(lane, clearer, fallen)
  const [blue, red] = [opened(lane, "RED", fallen), opened(lane, "BLUE", fallen)]
  const last = blue ? lane.towers.RED.at(-1) : lane.towers.BLUE.at(-1)
  if (blue === red || !last) return { at: lane.length / 2, ahead: null, tower: null }
  return { at: last.at, ahead: blue ? "BLUE" : "RED", tower: last }
}

export interface Soldier {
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
}

/** How long a fight lasts, in seconds: the next waves find the ground clear. */
const FIGHT = 22
/** How long a wave lasts that a hero clears, in seconds. */
const CLEARED = 4

/**
 * Every soldier on the map at a time of the match. `fronts` may hold the meeting places on their way from one set of
 * fallen towers to the next, by the code of the lane.
 */
export function soldiersAt(
  content: Pick<MapContent, "objects">,
  lanes: readonly WaveLane[],
  seconds: number,
  fallen: ReadonlySet<string>,
  clearers = NOBODY,
  fronts?: ReadonlyMap<string, number>,
): Soldier[] {
  const starts = departures(content, seconds, 6)
  return lanes.flatMap((lane) => {
    const { path } = lane.lane
    const { at: settled, ahead } = frontOf(lane, fallen, clearers)
    const losing = clearers.has(lane.lane.code) ? CLEARED : FIGHT * 0.5
    const front = fronts?.get(lane.lane.code) ?? settled
    return SIDES.flatMap((side) =>
      starts.flatMap((start) => {
        const wave = waveOf(lanes, lane, side, start, fallen).flatMap(({ code, count }) =>
          Array.from({ length: count }, () => code),
        )
        const come = (walked(start + MUSTER, seconds) * lane.length) / 2
        const way = side === "BLUE" ? front : lane.length - front
        // A wave fights from when it has come to the front; the side that holds the other down lives longer.
        const fought = Math.max(0, come - way + REACH) / ((walked(seconds, seconds + 1) * lane.length) / 2)
        const lasts = ahead === side ? FIGHT * 1.35 : ahead ? losing : FIGHT
        return wave.flatMap((code, index): Soldier[] => {
          const behind = REACH + index * GAP
          const at = Math.min(come - index * GAP, way - behind)
          // The first ranks fall first.
          const left = (lasts * (index + 1)) / wave.length - fought
          const shown = Math.min(1, Math.max(0, at) / 1.5, Math.max(0, left) / 1.2)
          if (shown <= 0) return []
          const share = (side === "BLUE" ? at : lane.length - at) / lane.length
          const [here, next] = [alongPath(path, share), alongPath(path, share + (side === "BLUE" ? 0.004 : -0.004))]
          const turn = (Math.atan2(next.y - here.y, next.x - here.x) * 180) / Math.PI
          // Two abreast, so the ones behind are seen past the ones before.
          const aside = ((index % 2) - 0.5) * 0.9
          const across = ((turn + 90) * Math.PI) / 180
          return [
            {
              code,
              side,
              x: here.x + Math.cos(across) * aside,
              y: here.y + Math.sin(across) * aside,
              turn: turn - 90,
              shown,
              stride: at,
              fighting: at >= way - behind,
            },
          ]
        })
      }),
    )
  })
}

/** Where the soldiers of a lane meet, as a point of the map. */
export interface Meeting extends MapPoint, Omit<Front, "at"> {
  lane: WaveLane
}

/** The meeting place of every lane once the waves have settled. */
export const meetings = (lanes: readonly WaveLane[], fallen: ReadonlySet<string>, clearers = NOBODY): Meeting[] =>
  lanes.map((lane) => {
    const { at, ...front } = frontOf(lane, fallen, clearers)
    return { lane, ...front, ...alongPath(lane.lane.path, at / lane.length) }
  })

/** The stretch of a lane on which its soldiers can meet, whoever clears them: a line between the two farthest places. */
export function contested(lane: WaveLane, fallen: ReadonlySet<string>): MapPoint[] {
  const [from, to] = [farthest(lane, "RED", fallen).at, farthest(lane, "BLUE", fallen).at]
  const steps = Math.max(1, Math.round((to - from) / 2))
  return Array.from({ length: steps + 1 }, (_, step) =>
    alongPath(lane.lane.path, (from + ((to - from) * step) / steps) / lane.length),
  )
}

/** How many of the strongest soldiers a side gets in one wave over all lanes: the common ones and the enhanced one. */
export function strongest(lanes: readonly WaveLane[], side: Side, seconds: number, fallen: ReadonlySet<string>) {
  const ranks = lanes.flatMap((lane) => waveOf(lanes, lane, side, seconds, fallen))
  const count = (code: string) => ranks.filter((rank) => rank.code === code).reduce((sum, rank) => sum + rank.count, 0)
  return { common: count(SUPER), enhanced: count(GRAND) }
}
