import type { Ring } from "./lands.ts"

/** A country as cells of one size: 1 where it has land. */
export type LandGrid = {
  /** The upper left corner of the first cell, and the side of a cell, in map units. */
  left: number
  top: number
  cell: number
  columns: number
  rows: number
  land: Uint8Array
  /** How many cells have land. */
  count: number
}

/** The box around some rings. */
export function boundsOf(rings: readonly Ring[]) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const ring of rings)
    for (let at = 0; at < ring.length; at += 2) {
      left = Math.min(left, ring[at]!)
      right = Math.max(right, ring[at]!)
      top = Math.min(top, ring[at + 1]!)
      bottom = Math.max(bottom, ring[at + 1]!)
    }
  return { left, top, right, bottom }
}

/** The area inside a ring. */
export function ringArea(ring: Ring) {
  let sum = 0
  for (let at = 0; at < ring.length; at += 2) {
    const next = (at + 2) % ring.length
    sum += ring[at]! * ring[next + 1]! - ring[next]! * ring[at + 1]!
  }
  return Math.abs(sum / 2)
}

/** Reads the outline of a country into about `cells` cells of land, with a rim of sea around it. */
export function landGrid(rings: readonly Ring[], cells: number): LandGrid {
  const area = rings.reduce((sum, ring) => sum + ringArea(ring), 0)
  const cell = Math.sqrt(area / cells)
  const bounds = boundsOf(rings)
  const [left, top] = [bounds.left - cell * 1.5, bounds.top - cell * 1.5]
  const columns = Math.ceil((bounds.right - left) / cell) + 2
  const rows = Math.ceil((bounds.bottom - top) / cell) + 2
  const land = new Uint8Array(columns * rows)
  let count = 0
  // Each row is crossed at the middle of its cells: between an odd crossing of the outline and the next one is land.
  const crossings: number[][] = Array.from({ length: rows }, () => [])
  for (const ring of rings)
    for (let at = 0; at < ring.length; at += 2) {
      const next = (at + 2) % ring.length
      let [x1, y1, x2, y2] = [ring[at]!, ring[at + 1]!, ring[next]!, ring[next + 1]!]
      if (y1 > y2) [x1, y1, x2, y2] = [x2, y2, x1, y1]
      const first = Math.ceil((y1 - top) / cell - 0.5)
      for (let row = first; row < rows; row += 1) {
        const y = top + (row + 0.5) * cell
        if (y >= y2) break
        crossings[row]!.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1))
      }
    }
  crossings.forEach((found, row) => {
    found.sort((a, b) => a - b)
    for (let at = 0; at + 1 < found.length; at += 2) {
      const from = Math.max(0, Math.ceil((found[at]! - left) / cell - 0.5))
      const to = Math.min(columns - 1, Math.floor((found[at + 1]! - left) / cell - 0.5))
      for (let column = from; column <= to; column += 1) {
        const index = row * columns + column
        if (!land[index]) count += 1
        land[index] = 1
      }
    }
  })
  return { left, top, cell, columns, rows, land, count }
}

/** The middle of a cell, in map units. */
export const cellAt = (grid: LandGrid, index: number): [number, number] => [
  grid.left + ((index % grid.columns) + 0.5) * grid.cell,
  grid.top + (Math.floor(index / grid.columns) + 0.5) * grid.cell,
]

/** Whether a place lies inside some rings: a ring inside another one is a hole. */
export function insideRings(rings: readonly Ring[], x: number, y: number) {
  let inside = false
  for (const ring of rings)
    for (let at = 0, last = ring.length - 2; at < ring.length; last = at, at += 2) {
      const [x1, y1, x2, y2] = [ring[at]!, ring[at + 1]!, ring[last]!, ring[last + 1]!]
      if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside
    }
  return inside
}
