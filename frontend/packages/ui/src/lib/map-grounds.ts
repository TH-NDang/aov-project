// The open ground of a battlefield map as shapes: a lane as wide as the walls and the jungle leave it, and the areas as
// they are traced. No React and no DOM.

import {
  alongPath,
  centre,
  inside,
  isWalked,
  terrainOf,
  type MapArea,
  type MapContent,
  type MapLane,
  type MapPoint,
  type Side,
} from "./battle-map.ts"
import { settle, type Territory } from "./map-territory.ts"

/** A part of the ground with a name. */
export interface Ground {
  /** The code of its lane or area. */
  ref: string
  name: string
  kind: "lane" | "river" | "land"
  side: Side | null
  outline: MapPoint[]
  /** Where its name may stand, the best place first; none for a lane, which wears the mark of its role. */
  spots: MapPoint[]
}

/** How far from its middle a lane may reach where nothing bounds it, and how near the map's edge, in percent. */
const REACH = 4.8
const EDGE = 0.8

/** How many places along a lane its width is taken at, and over how many of them either way it is evened out. */
const STATIONS = 96
const EVEN = 8

/** The river is an area as well, known by its code. */
const RIVER = "song"

/** The areas a base stands in, where a lane begins and ends. */
const homes = (content: Pick<MapContent, "areas" | "objects">) => {
  const bases = content.objects.filter(({ glyph }) => glyph === "BASE").flatMap(({ positions }) => positions)
  return content.areas.filter(({ outline }) => bases.some((base) => inside(base, outline)))
}

/** The narrowest width around each place, evened out, so one rock beside a lane bends its edge instead of notching it. */
function evened(widths: readonly number[]) {
  const around = (values: readonly number[], index: number) => values.slice(Math.max(0, index - EVEN), index + EVEN + 1)
  const least = widths.map((_, index) => Math.min(...around(widths, index)))
  return least.map((_, index) => {
    const near = around(least, index)
    return near.reduce((sum, width) => sum + width, 0) / near.length
  })
}

/** The ground of a lane between the two bases, as wide as the jungle, the walls and the edge of the map leave it. */
export function laneOutline(content: Pick<MapContent, "areas" | "objects" | "terrain">, lane: MapLane): MapPoint[] {
  if (lane.path.length < 2) return []
  const bounds = [...terrainOf(content, "JUNGLE"), ...terrainOf(content, "WALL")].map(({ outline }) => outline)
  const starts = homes(content).map(({ outline }) => outline)
  const stations = Array.from({ length: STATIONS + 1 }, (_, index) => {
    const share = index / STATIONS
    const [before, after] = [
      alongPath(lane.path, Math.max(0, share - 0.02)),
      alongPath(lane.path, Math.min(1, share + 0.02)),
    ]
    const step = Math.hypot(after.x - before.x, after.y - before.y) || 1
    return {
      at: alongPath(lane.path, share),
      across: { x: -(after.y - before.y) / step, y: (after.x - before.x) / step },
    }
  }).filter(({ at }) => !starts.some((outline) => inside(at, outline)))
  const bank = (way: 1 | -1) => {
    const widths = stations.map(({ at, across }) => {
      for (let off = 0.4; off < REACH; off += 0.2) {
        const point = { x: at.x + across.x * off * way, y: at.y + across.y * off * way }
        const out = Math.min(point.x, point.y) < EDGE || Math.max(point.x, point.y) > 100 - EDGE
        if (out || bounds.some((outline) => inside(point, outline))) return off - 0.2
      }
      return REACH
    })
    return evened(widths).map((width, index) => {
      const { at, across } = stations[index]!
      return { x: at.x + across.x * width * way, y: at.y + across.y * width * way }
    })
  }
  return [...bank(1), ...bank(-1).reverse()]
}

/** The lanes soldiers walk, as ground. */
export const laneGrounds = (content: Pick<MapContent, "areas" | "lanes" | "objects" | "terrain">): Ground[] =>
  content.lanes.filter(isWalked).map((lane) => ({
    ref: lane.code,
    name: lane.name,
    kind: "lane",
    side: null,
    outline: laneOutline(content, lane),
    spots: [],
  }))

/** Places inside an outline for its name: the middle first, then ever further from it. */
function namePlaces(outline: readonly MapPoint[]): MapPoint[] {
  const middle = centre(outline)
  const steps = [-16, -12, -8, -4, 0, 4, 8, 12, 16]
  return steps
    .flatMap((y) => steps.map((x) => ({ x: middle.x + x, y: middle.y + y })))
    .filter((point) => inside(point, outline))
    .sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y))
}

export const areaGround = ({ code, name, side, outline }: MapArea): Ground => ({
  ref: code,
  name,
  kind: code === RIVER ? "river" : "land",
  side: side ?? null,
  outline: [...outline],
  spots: namePlaces(outline),
})

/** A ground with the part of the map it has to itself, which is what is drawn of it. */
export type SettledGround = Ground & Territory

/** The areas and lanes of a map, each with its own part of it. */
export function groundsOf(content: Pick<MapContent, "areas" | "lanes" | "objects" | "terrain">): SettledGround[] {
  const grounds = [...content.areas.map(areaGround), ...laneGrounds(content)]
  const parts = settle(grounds)
  return grounds.map((ground, index) => ({ ...ground, ...parts[index]! }))
}
