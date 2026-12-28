import { cellAt, type LandGrid } from "./land-grid.ts"
import { ownerOnMap, type Site } from "./territories.ts"
import type { Wobble } from "./wobble.ts"

/** A round place for a logo inside a territory, in map units. */
export type LogoPlace = { x: number; y: number; radius: number }

/** The squared distance of every cell of a row to its nearest hole, holes being 0 in `from` (Felzenszwalb and Huttenlocher). */
function nearestInRow(from: Float64Array, out: Float64Array, length: number) {
  const hulls = new Int32Array(length)
  const starts = new Float64Array(length + 1)
  let last = 0
  starts[0] = -Infinity
  starts[1] = Infinity
  const meet = (a: number, b: number) => (from[a]! + a * a - (from[b]! + b * b)) / (2 * a - 2 * b)
  for (let at = 1; at < length; at += 1) {
    let start = meet(at, hulls[last]!)
    while (start <= starts[last]!) {
      last -= 1
      start = meet(at, hulls[last]!)
    }
    last += 1
    hulls[last] = at
    starts[last] = start
    starts[last + 1] = Infinity
  }
  last = 0
  for (let at = 0; at < length; at += 1) {
    while (starts[last + 1]! < at) last += 1
    out[at] = (at - hulls[last]!) ** 2 + from[hulls[last]!]!
  }
}

/** How far each cell of a territory is from the nearest one outside it, in cells, within the box of the territory. */
function roomInside(grid: LandGrid, cells: readonly number[]) {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const index of cells) {
    const [column, row] = [index % grid.columns, Math.floor(index / grid.columns)]
    left = Math.min(left, column)
    right = Math.max(right, column)
    top = Math.min(top, row)
    bottom = Math.max(bottom, row)
  }
  left -= 1
  top -= 1
  const [width, height] = [right - left + 2, bottom - top + 2]
  const far = (width + height) ** 2
  const squares = new Float64Array(width * height)
  for (const index of cells)
    squares[(Math.floor(index / grid.columns) - top) * width + (index % grid.columns) - left] = far
  const longest = Math.max(width, height)
  const [line, out] = [new Float64Array(longest), new Float64Array(longest)]
  for (let column = 0; column < width; column += 1) {
    for (let row = 0; row < height; row += 1) line[row] = squares[row * width + column]!
    nearestInRow(line, out, height)
    for (let row = 0; row < height; row += 1) squares[row * width + column] = out[row]!
  }
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) line[column] = squares[row * width + column]!
    nearestInRow(line, out, width)
    for (let column = 0; column < width; column += 1) squares[row * width + column] = out[column]!
  }
  return cells.map((index) => {
    const at = (Math.floor(index / grid.columns) - top) * width + (index % grid.columns) - left
    // From the middle of a cell to the near edge of the first one outside.
    return Math.sqrt(squares[at]!) - 0.5
  })
}

/**
 * The places of a team's logos in its territory, the roomiest first: the largest circle that fits, then the largest one
 * in what is left, and so on, down to `least` of the first or a cell and a half. Together they draw the shape of the
 * land.
 */
export function logoPlaces(
  grid: LandGrid,
  sites: readonly Site[],
  wobble: Wobble,
  { most = 28, least = 0.13 } = {},
): Map<string, LogoPlace[]> {
  const owned: number[][] = sites.map(() => [])
  grid.land.forEach((land, index) => {
    if (!land) return
    owned[ownerOnMap(sites, wobble, ...cellAt(grid, index))]?.push(index)
  })
  return new Map(
    sites.map(({ id }, own) => {
      const cells = owned[own]!
      const places: LogoPlace[] = []
      if (!cells.length) return [id, places]
      const room = roomInside(grid, cells)
      const spots = cells.map((index) => cellAt(grid, index))
      while (places.length < most) {
        let best = 0
        for (let at = 1; at < room.length; at += 1) if (room[at]! > room[best]!) best = at
        const [x, y] = spots[best]!
        const radius = room[best]! * grid.cell
        const first = places[0]?.radius ?? radius
        if (radius < grid.cell * 0.5 || (places.length && (radius < first * least || radius < grid.cell * 1.5))) break
        places.push({ x, y, radius })
        spots.forEach(([otherX, otherY], at) => {
          room[at] = Math.min(room[at]!, Math.hypot(otherX - x, otherY - y) / grid.cell - radius / grid.cell)
        })
      }
      return [id, places]
    }),
  )
}
