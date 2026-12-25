// What shows where the bushes stood once the reader has turned them off. The pictures of the ground have the bushes in
// them and the relief rises under each, so a cleared bush lies flat and wears a piece of the floor beside it. No DOM
// and no drawing, so it runs under `node --test`.

import { terrainOf, type MapContent, type MapPoint } from "@aov/ui/lib/battle-map"
import { away, beyond } from "./model/fields.ts"
import { heightAt, type Heights } from "./relief-ground.ts"

/** Red, green and blue of the picture of the ground at a place, each from 0 to 255. */
export type FloorColor = (x: number, y: number) => readonly [number, number, number]

/** How far past its outline a bush is cleared whole, as its blades hang over, and how far the change to the floor takes. */
const OVER = 0.8
const SOFT = 0.9
/** The least and the most a piece of floor is moved, all of it in percent of the map. */
const NEAR = 1.5
const FAR = 13

/** The kinds of floor beside grass, which is 0; the last is no floor, but a rock, another bush or what stands there. */
const WATER = 1
const ROAD = 2
const TAKEN = 3
/** How far the slabs of a road reach from its middle. */
const WIDE = 3.4

/** The square grid the kinds of floor are kept on, over the map alone. */
const CELLS = 200
const CELL = 100 / CELLS

/** Goes over the points `step` apart, counted from `start`, that lie no further than `reach` from an outline. */
function around(
  outline: readonly MapPoint[],
  reach: number,
  { start, step, count }: { start: number; step: number; count: number },
  visit: (x: number, y: number, out: number, column: number, row: number) => void,
  closed = true,
) {
  const range = (values: number[]) => [
    Math.max(0, Math.ceil((Math.min(...values) - reach - start) / step)),
    Math.min(count - 1, Math.floor((Math.max(...values) + reach - start) / step)),
  ]
  const [left, right] = range(outline.map(({ x }) => x)) as [number, number]
  const [top, bottom] = range(outline.map(({ y }) => y)) as [number, number]
  for (let row = top; row <= bottom; row++)
    for (let column = left; column <= right; column++) {
      const [x, y] = [start + column * step, start + row * step]
      const out = closed ? beyond(x, y, outline) : away(x, y, outline, false)
      if (out <= reach) visit(x, y, out, column, row)
    }
}

/** What kind of floor lies in each cell of the map. */
function floorOf(content: Pick<MapContent, "objects" | "terrain" | "lanes">) {
  const kinds = new Uint8Array(CELLS * CELLS)
  const grid = { start: CELL / 2, step: CELL, count: CELLS }
  const fill = (kind: number, outline: readonly MapPoint[], reach: number, closed = true) =>
    around(outline, reach, grid, (_x, _y, _out, column, row) => (kinds[row * CELLS + column] = kind), closed)
  for (const { path } of content.lanes) if (path.length > 1) fill(ROAD, path, WIDE, false)
  for (const { outline } of terrainOf(content, "RIVER")) fill(WATER, outline, 0)
  for (const { outline } of terrainOf(content, "WALL")) fill(TAKEN, outline, 0.6)
  for (const { outline } of terrainOf(content, "BUSH")) fill(TAKEN, outline, 1.1)
  for (const { positions } of content.objects) for (const spot of positions) fill(TAKEN, [spot], 2)
  return (x: number, y: number) =>
    x < 0 || y < 0 || x >= 100 || y >= 100 ? TAKEN : kinds[Math.floor(y / CELL) * CELLS + Math.floor(x / CELL)]!
}

/**
 * For every point of the grid of heights four numbers: how far aside the floor lies that shows once the bushes are gone,
 * its height, and how much of the point is cleared. Each bush takes the piece of floor that goes best with what lies
 * around it; the rocks beside it stay as they are.
 */
export function clearBushes(
  content: Pick<MapContent, "objects" | "terrain" | "lanes">,
  heights: Heights,
  color: FloorColor,
): Float32Array {
  const { size, margin } = heights
  const step = (100 + 2 * margin) / size
  const floor = floorOf(content)
  const rocks = terrainOf(content, "WALL").map(({ outline }) => outline)
  const rivers = terrainOf(content, "RIVER").map(({ outline }) => outline)
  const roads = content.lanes.map(({ path }) => path).filter((path) => path.length > 1)
  /** The kind of floor that would lie at a place in a bush. */
  const under = (x: number, y: number) =>
    rivers.some((river) => beyond(x, y, river) < 0)
      ? WATER
      : roads.some((road) => away(x, y, road, false) < WIDE)
        ? ROAD
        : 0

  const cleared = new Float32Array(size * size * 4)
  for (const { outline: bush } of terrainOf(content, "BUSH")) {
    const beside = rocks.filter((rock) => bush.some(({ x, y }) => away(x, y, rock, true) < 4))
    /** How far the nearest rock is. */
    const toRock = (x: number, y: number) => Math.min(9, ...beside.map((rock) => beyond(x, y, rock)))
    const inner: { x: number; y: number; own: number }[] = []
    const rim: { x: number; y: number; own: readonly number[] }[] = []
    around(bush, OVER + SOFT + 0.6, { start: 0, step: 0.5, count: CELLS }, (x, y, out) => {
      const rock = toRock(x, y)
      if (rock > 0.2) inner.push({ x, y, own: under(x, y) })
      if (out > OVER && rock > 0.6) rim.push({ x, y, own: color(x, y) })
    })
    let best = { cost: Infinity, dx: 0, dy: 0 }
    for (let far = NEAR; far <= FAR; far += 0.5)
      for (let way = 0; way < 24; way++) {
        const dx = Math.cos((way * Math.PI) / 12) * far
        const dy = Math.sin((way * Math.PI) / 12) * far
        let odd = 0
        for (const { x, y, own } of inner) {
          const kind = floor(x + dx, y + dy)
          odd += kind === TAKEN ? 400 : kind === own ? 0 : 70
        }
        let cost = far * 0.6 + odd / (inner.length || 1)
        if (cost >= best.cost) continue
        for (const { x, y, own } of rim) {
          const other = color(x + dx, y + dy)
          for (let part = 0; part < 3; part++) cost += (Math.abs(own[part]! - other[part]!) * 3) / rim.length
        }
        if (cost < best.cost) best = { cost, dx, dy }
      }
    // A little further than it is seen, so no triangle has the way aside at one corner only.
    const points = { start: step / 2 - margin, step, count: size }
    around(bush, OVER + SOFT + 2 * step, points, (x, y, out, column, row) => {
      const point = (row * size + column) * 4
      const open = Math.min((OVER + SOFT - out) / SOFT, out < 0 ? 1 : (toRock(x, y) + 0.1) / 0.4)
      const share = Math.min(1, Math.max(0, open))
      if (share < cleared[point + 3]!) return
      const high = Math.min(heightAt(heights, x + best.dx, y + best.dy), 0.1)
      cleared.set([best.dx, best.dy, high, share * share * (3 - 2 * share)], point)
    })
  }
  return cleared
}
