// What the ground of the model is made of, as distances on a square grid: the shader reads them between the points, so
// the bank of a river or the edge of a road stays a clean line however close the reader comes. No DOM and no drawing.

import { heads, inside, terrainOf, type MapContent, type MapPoint } from "@aov/ui/lib/battle-map"

/** How far the ground runs past every edge of the map. */
export const MARGIN = 11

export interface Fields {
  size: number
  /**
   * Four numbers a point, distances in percent of the map: to the bank of the river (negative in the water), to the
   * middle of the nearest lane, to the edge of a base's floor (negative on it) and to the foot of the nearest rock or bush.
   */
  ground: Float32Array
  /** Four more: to the nearest tower or base, to the nearest camp, to the nearest cave's middle, and the side: 1 is red. */
  places: Float32Array
}

/** The shortest way from a point to a line of points. */
export function away(x: number, y: number, line: readonly MapPoint[], closed: boolean) {
  let nearest = Infinity
  for (let index = closed ? 0 : 1; index < line.length; index++) {
    const a = line[(index + line.length - 1) % line.length]!
    const b = line[index]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const share = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    nearest = Math.min(nearest, (x - a.x - share * dx) ** 2 + (y - a.y - share * dy) ** 2)
  }
  return Math.sqrt(nearest)
}

/** How far outside an outline a point lies, below 0 inside it. */
export const beyond = (x: number, y: number, outline: readonly MapPoint[]) =>
  away(x, y, outline, true) * (inside({ x, y }, outline) ? -1 : 1)

/** A big value that still reads well between points. */
const FAR = 40

/** The objects of the map by what the model builds for them. */
export function standing(content: MapContent) {
  const spots = (glyphs: readonly string[]) =>
    heads(content)
      .filter((object) => object.glyph && glyphs.includes(object.glyph))
      .flatMap((object) => object.positions.map((spot) => ({ ...spot, code: object.code, glyph: object.glyph! })))
  return {
    towers: spots(["TOWER"]),
    bases: spots(["BASE"]),
    altars: spots(["ALTAR"]),
    camps: spots(["MONSTER", "GIANT"]),
    caves: spots(["CAESAR", "DRAGON"]).filter((spot) => Math.min(spot.x, spot.y, 100 - spot.x, 100 - spot.y) > 10),
  }
}

/** The floor of each base: the area round its main building. */
export const baseFloors = (content: MapContent) => {
  const { bases } = standing(content)
  return content.areas.filter((area) => area.side && bases.some((base) => inside(base, area.outline)))
}

export function buildFields(content: MapContent, size = 384): Fields {
  const ground = new Float32Array(size * size * 4).fill(FAR)
  const places = new Float32Array(size * size * 4).fill(FAR)
  const step = (100 + 2 * MARGIN) / size
  const at = (index: number) => (index + 0.5) * step - MARGIN
  /** Keeps the nearest of some outlines in one channel, looking only `reach` around each. */
  const near = (
    into: Float32Array,
    channel: number,
    line: readonly MapPoint[],
    reach: number,
    measure: (x: number, y: number) => number,
  ) => {
    const xs = line.map((point) => point.x)
    const ys = line.map((point) => point.y)
    const first = (low: number) => Math.max(0, Math.floor((low - reach + MARGIN) / step))
    const last = (high: number) => Math.min(size - 1, Math.ceil((high + reach + MARGIN) / step))
    for (let row = first(Math.min(...ys)); row <= last(Math.max(...ys)); row++)
      for (let column = first(Math.min(...xs)); column <= last(Math.max(...xs)); column++) {
        const index = (row * size + column) * 4 + channel
        into[index] = Math.min(into[index]!, measure(at(column), at(row)))
      }
  }
  for (const { outline } of terrainOf(content, "RIVER")) near(ground, 0, outline, 12, (x, y) => beyond(x, y, outline))
  for (const { path } of content.lanes) if (path.length > 1) near(ground, 1, path, 8, (x, y) => away(x, y, path, false))
  for (const { outline } of baseFloors(content)) near(ground, 2, outline, 10, (x, y) => beyond(x, y, outline))
  for (const kind of ["WALL", "BUSH"] as const)
    for (const { outline } of terrainOf(content, kind)) near(ground, 3, outline, 4, (x, y) => beyond(x, y, outline))

  const { towers, bases, camps, caves } = standing(content)
  const spots = (channel: number, list: readonly MapPoint[], reach: number) => {
    for (const spot of list) near(places, channel, [spot], reach, (x, y) => Math.hypot(x - spot.x, y - spot.y))
  }
  spots(0, [...towers, ...bases], 14)
  spots(1, camps, 10)
  spots(2, caves, 14)
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++)
      places[(row * size + column) * 4 + 3] = (at(column) - at(row)) / 100 + 0.5
  return { size, ground, places }
}

/** Reads one channel of the fields at a place, for what is built on the ground. */
export function readField(fields: Fields, layer: "ground" | "places", channel: number, x: number, y: number) {
  const step = (100 + 2 * MARGIN) / fields.size
  const index = (value: number) => Math.min(fields.size - 1, Math.max(0, Math.round((value + MARGIN) / step - 0.5)))
  return fields[layer][(index(y) * fields.size + index(x)) * 4 + channel]!
}

/** How low the river's bed lies under the ground. */
export const BED = 0.75

/** The height of the ground at a place: flat, and down to the bed of the river over a soft bank. */
export function groundHeight(bank: number) {
  const share = Math.min(1, Math.max(0, (0.5 - bank) / 1.9))
  return -BED * share * share * (3 - 2 * share)
}
