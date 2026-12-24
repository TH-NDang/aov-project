// The waves of soldiers of a battlefield map: who walks in them, how far they have come at a time of the match and where
// the two sides meet, by which towers still stand and who clears them. Everything follows from the time and those two
// alone, so a reader can drag the match back and forth. No React and no DOM.

import {
  alongPath,
  isWalked,
  refOf,
  type MapContent,
  type MapLane,
  type MapObject,
  type MapPoint,
  type Side,
} from "./battle-map.ts"

/** What the map calls the soldiers. */
export const MELEE = "linh-can-chien"
export const RANGED = "linh-danh-xa"
export const CROSSBOW = "no-cong-thanh"
export const CANNON = "phao-cong-thanh"
export const SUPER = "linh-sieu-cap"
export const GRAND = "linh-sieu-cap-cuong-hoa"

/**
 * How long a wave takes from its base to the middle of a side lane and of the middle lane, from each time of the match
 * on, in seconds. Both sides walk alike, and those of the middle lane get ahead from minute 12 (fitted to every wave of
 * four matches in training mode, 24/12/2026; two AIC 2026 games lie within it).
 */
const HALF_WAY: readonly (readonly [from: number, side: number, middle: number])[] = [
  [0, 21.9, 21.2],
  [480, 19.9, 19.3],
  [720, 19.1, 17.1],
  [900, 17.5, 16.2],
]

/** Since which time of the match soldiers walk as fast as they do at another. */
export const paceSince = (seconds: number) => HALF_WAY.filter(([from]) => from <= seconds).at(-1)?.[0] ?? 0

/** How long after its time a wave steps onto the lane, in seconds. */
export const MUSTER = 2

/** How far off a lane its towers may stand, in percent of the map. */
const BESIDE = 5

/**
 * How far a tower and a base shoot, in percent of the map: a tower by the ring the game draws round it (measured in
 * training mode, 24/12/2026), a base by how much further than a tower it shoots in Honor of Kings, where the towers come
 * out the same. Its ring in this game has not been seen.
 */
const SHOOTS = { TOWER: 7.7, BASE: 9.3 }

/** A tower or a base at a lane. */
export interface LaneTower extends MapPoint {
  ref: string
  object: MapObject
  side: Side
  /** How far along the lane it stands, in percent of the map from the blue end. */
  at: number
  /** How far it shoots, and the stretch of the lane that covers, along it like `at`. */
  reach: number
  covers: readonly [from: number, to: number]
}

/** A lane a wave walks, with its towers from the front one back to the base, and the base itself where there is one. */
export interface WaveLane {
  lane: MapLane
  length: number
  middle: boolean
  towers: Record<Side, LaneTower[]>
  bases: Record<Side, LaneTower | null>
}

const SIDES: readonly Side[] = ["BLUE", "RED"]
const other = (side: Side): Side => (side === "BLUE" ? "RED" : "BLUE")

export const lengthOf = (path: readonly MapPoint[]) =>
  path.slice(1).reduce((sum, point, index) => sum + Math.hypot(point.x - path[index]!.x, point.y - path[index]!.y), 0)

/** How far along a line its nearest point to a place lies, and how far off that is. */
export function nearest(path: readonly MapPoint[], place: MapPoint) {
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

/** The stretch of a line within reach of a place, round a point `at` along it. */
function covered(path: readonly MapPoint[], length: number, place: MapPoint, at: number, reach: number) {
  const sees = (along: number) => {
    const { x, y } = alongPath(path, along / length)
    return Math.hypot(x - place.x, y - place.y) <= reach
  }
  const [step, ends] = [0.1, [at, at] as [number, number]]
  while (ends[0] > 0 && sees(ends[0] - step)) ends[0] -= step
  while (ends[1] < length && sees(ends[1] + step)) ends[1] += step
  return ends
}

/** The lanes that soldiers walk, from the blue base to the red one. */
export function waveLanes(content: Pick<MapContent, "lanes" | "objects">): WaveLane[] {
  const placed = (kind: keyof typeof SHOOTS) =>
    content.objects
      .filter(({ glyph }) => glyph === kind)
      .flatMap((object) => object.positions.map((spot) => ({ object, reach: SHOOTS[kind], ...spot })))
  const [towers, bases] = [placed("TOWER"), placed("BASE")]
  return content.lanes.filter(isWalked).map((lane) => {
    const length = lengthOf(lane.path)
    const standing = (all: typeof towers, near: number) =>
      all.flatMap(({ object, x, y, side, key, reach }): LaneTower[] => {
        const { off, at } = nearest(lane.path, { x, y })
        if (!side || off >= near) return []
        const covers = covered(lane.path, length, { x, y }, at, reach)
        return [{ ref: refOf(object.code, key), object, side, x, y, at, reach, covers }]
      })
    const beside = standing(towers, BESIDE)
    const ends = standing(bases, SHOOTS.BASE)
    return {
      lane,
      length,
      middle: lane.glyph === "MID",
      towers: {
        BLUE: beside.filter(({ side }) => side === "BLUE").sort((a, b) => b.at - a.at),
        RED: beside.filter(({ side }) => side === "RED").sort((a, b) => a.at - b.at),
      },
      bases: {
        BLUE: ends.find(({ side }) => side === "BLUE") ?? null,
        RED: ends.find(({ side }) => side === "RED") ?? null,
      },
    }
  })
}

/** The tower of a lane that a reference names, which can fall, or null for anything else. */
export const towerOf = (lanes: readonly WaveLane[], ref: string): LaneTower | null =>
  lanes.flatMap(({ towers }) => [...towers.BLUE, ...towers.RED]).find((tower) => tower.ref === ref) ?? null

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

/** What of a side the enemy's soldiers come to first in a lane: its front tower that still stands, else its base. */
export const guardOf = ({ towers, bases }: WaveLane, side: Side, fallen: ReadonlySet<string>): LaneTower | null =>
  towers[side].find(({ ref }) => !fallen.has(ref)) ?? bases[side]

/** Those of every lane and both sides, each once: a base can guard more than one lane. */
export function guards(lanes: readonly WaveLane[], fallen: ReadonlySet<string>): LaneTower[] {
  const all = lanes.flatMap((lane) => SIDES.flatMap((side) => guardOf(lane, side, fallen) ?? []))
  return [...new Map(all.map((guard) => [guard.ref, guard])).values()]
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

/** How far a wave walks down a lane between two times of the match, in percent of the map. */
export function walked({ length, middle }: Pick<WaveLane, "length" | "middle">, from: number, to: number) {
  return HALF_WAY.reduce((sum, [start, side, mid], index) => {
    const end = HALF_WAY[index + 1]?.[0] ?? Infinity
    const time = Math.max(0, Math.min(to, end) - Math.max(from, start))
    return sum + (time / (middle ? mid : side)) * (length / 2)
  }, 0)
}

/**
 * The side whose heroes kill the enemy's soldiers as soon as they come, by the code of the lane. Where nobody does, the
 * lane is not named.
 */
export type Clearers = ReadonlyMap<string, Side>
const NOBODY: Clearers = new Map()

/** How long after a wave the next one sets out, in seconds, once towers fall. */
const BETWEEN = 30

/**
 * How far a wave comes before the enemy's next one meets it, in percent of the map from its own base. The faster the
 * soldiers of a lane, the nearer to the enemy's base that is.
 */
export function untilNext(lane: Pick<WaveLane, "length" | "middle">, seconds: number) {
  const pace = walked(lane, seconds, seconds + 1)
  return Math.min(lane.length, (lane.length + pace * BETWEEN) / 2)
}

/** Where the soldiers of a lane meet. */
export interface Front {
  /** In percent of the map from the blue end of the lane. */
  at: number
  /** The side that holds the other down, or null when neither does. */
  ahead: Side | null
  /** The tower they come up to, or null in the middle of the lane and at a base. */
  tower: LaneTower | null
  /** Whether the enemy's next wave stops them on the way to it. */
  short?: boolean
}

/**
 * How far the soldiers of a side get when nothing meets them on the way: to the first tower that still stands, and to
 * the enemy's base at the end of the lane once none does.
 */
export function farthest(lane: WaveLane, side: Side, fallen: ReadonlySet<string>): Front {
  const tower = lane.towers[other(side)].find(({ ref }) => !fallen.has(ref)) ?? null
  return { at: tower?.at ?? (side === "BLUE" ? lane.length : 0), ahead: side, tower }
}

/**
 * Where the two sides meet in a lane at a time of the match. A wave whose enemies are cleared walks on until a tower
 * stops it or, before that, the enemy's next wave, so the more towers have fallen, the further that is: with only the inner one
 * left, the fast soldiers of the middle lane meet right at it from minute 12 on, those of a side lane before it. Where
 * nobody clears, even waves meet in the middle and the strongest soldiers push up to where the last tower stood (seen in
 * training mode, 23/12/2026).
 */
export function frontOf(lane: WaveLane, fallen: ReadonlySet<string>, clearers = NOBODY, seconds = 0): Front {
  const clearer = clearers.get(lane.lane.code)
  if (clearer) {
    const goal = farthest(lane, clearer, fallen)
    if (!goal.tower) return goal
    const met = untilNext(lane, seconds)
    const place = clearer === "BLUE" ? met : lane.length - met
    const short = clearer === "BLUE" ? place < goal.at : place > goal.at
    return short ? { ...goal, at: place, short } : goal
  }
  const [blue, red] = [opened(lane, "RED", fallen), opened(lane, "BLUE", fallen)]
  const last = blue ? lane.towers.RED.at(-1) : lane.towers.BLUE.at(-1)
  if (blue === red || !last) return { at: lane.length / 2, ahead: null, tower: null }
  return { at: last.at, ahead: blue ? "BLUE" : "RED", tower: last }
}

/** Where the soldiers of a lane meet, as a point of the map. */
export interface Meeting extends MapPoint, Omit<Front, "at"> {
  lane: WaveLane
  /** Whether a tower or a base shoots there. */
  covered: boolean
}

/** The meeting place of every lane once the waves have settled. */
export const meetings = (
  lanes: readonly WaveLane[],
  fallen: ReadonlySet<string>,
  clearers = NOBODY,
  seconds = 0,
): Meeting[] =>
  lanes.map((lane) => {
    const { at, ...front } = frontOf(lane, fallen, clearers, seconds)
    const covered = guards([lane], fallen).some(({ covers: [from, to] }) => at >= from && at <= to)
    return { lane, covered, ...front, ...alongPath(lane.lane.path, at / lane.length) }
  })

/** The stretch of a lane on which its soldiers can meet, whoever clears them: a line between the two farthest places. */
export function contested(lane: WaveLane, fallen: ReadonlySet<string>, seconds = 0): MapPoint[] {
  const cleared = (side: Side) => frontOf(lane, fallen, new Map([[lane.lane.code, side]]), seconds).at
  const [from, to] = [cleared("RED"), cleared("BLUE")]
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
