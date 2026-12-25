// The grounds of a battlefield map settled among each other: every spot belongs to one of them, two that touch share one
// border, and every border is a curve. Traced outlines have few points, cross each other and leave slits between them, so
// drawn as they are they look jagged. No React and no DOM.

import type { MapPoint, Side } from "./battle-map.ts"

/** What settling needs to know of a ground. */
export interface Claim {
  kind: "lane" | "river" | "land"
  side: Side | null
  outline: readonly MapPoint[]
}

/** Cells along a side of the map. */
const CELLS = 200
const CELL = 100 / CELLS
/** How far a ground spreads over the slit between it and the next, in cells. */
const SPREAD = 8
/** How near the edge of the map it spreads, in cells. */
const EDGE = 2
/** How round the borders are, in cells: three passes of a mean this far either way. */
const ROUND = 3
/** Empty cells around the map, as wide as a border is round, so every one closes at the edge. */
const PAD = 3 * ROUND + 1
const SIZE = CELLS + 2 * PAD

/** Who keeps a spot that several outlines cover: a pit in a jungle, then a lane, then the river it crosses. */
const rank = ({ kind, side }: Claim) => (kind === "lane" ? 1 : kind === "river" ? 2 : side ? 3 : 0)

/** The part of the map a ground has to itself. */
export interface Territory {
  /** Its borders as closed curves; filled with the even-odd rule. */
  rings: MapPoint[][]
  /** How deep inside it every cell lies, from 0 outside and at the border to 1, row by row over `TERRITORY_CELLS` a side. */
  depth: Float32Array
}

export const TERRITORY_CELLS = CELLS

/** A ring of fewer points is a crumb between two borders, not a part of a ground. */
const SPECK = 24

/** Marks the cells of the padded grid whose middle an outline holds. */
function cover(outline: readonly MapPoint[], visit: (cell: number) => void) {
  for (let row = 0; row < CELLS; row++) {
    const y = (row + 0.5) * CELL
    const cuts: number[] = []
    outline.forEach((point, index) => {
      const next = outline[(index + 1) % outline.length]!
      if (point.y > y !== next.y > y) cuts.push(point.x + ((y - point.y) / (next.y - point.y)) * (next.x - point.x))
    })
    cuts.sort((a, b) => a - b)
    for (let cut = 0; cut + 1 < cuts.length; cut += 2) {
      const last = Math.min(CELLS - 1, Math.ceil(cuts[cut + 1]! / CELL - 0.5) - 1)
      for (let column = Math.max(0, Math.ceil(cuts[cut]! / CELL - 0.5)); column <= last; column++)
        visit((row + PAD) * SIZE + column + PAD)
    }
  }
}

/** Lets every ground spread by a cell at a time over the free cells beside it. */
function spread(owner: Int16Array) {
  for (let step = 0; step < SPREAD; step++) {
    const before = owner.slice()
    for (let row = PAD + EDGE; row < PAD + CELLS - EDGE; row++)
      for (let column = PAD + EDGE; column < PAD + CELLS - EDGE; column++) {
        const cell = row * SIZE + column
        if (before[cell] !== -1) continue
        const beside = [cell - 1, cell + 1, cell - SIZE, cell + SIZE].find((next) => before[next]! >= 0)
        if (beside !== undefined) owner[cell] = before[beside]!
      }
  }
}

/** A mean over the cells around each, along rows and then along columns, a few times over: close to a soft blur. */
function soften(values: Float32Array) {
  let from: Float32Array = values
  let to: Float32Array = new Float32Array(values.length)
  for (let pass = 0; pass < 3; pass++)
    for (const [along, line] of [
      [1, SIZE],
      [SIZE, 1],
    ] as const) {
      for (let row = 0; row < SIZE; row++) {
        const start = row * line
        let sum = 0
        for (let index = -ROUND; index < SIZE; index++) {
          if (index + ROUND < SIZE) sum += from[start + (index + ROUND) * along]!
          if (index - ROUND - 1 >= 0) sum -= from[start + (index - ROUND - 1) * along]!
          if (index >= 0) to[start + index * along] = sum / (2 * ROUND + 1)
        }
      }
      ;[from, to] = [to, from]
    }
  return from
}

/** The curves along which a field crosses zero, as closed rings around where it is above. */
function borders(field: Float32Array): MapPoint[][] {
  // Every side of a cell the border crosses is one point; it leads on to the next one of the same cell.
  const next = new Map<number, number>()
  const spot = (side: number): MapPoint => {
    const upright = side % 2 === 1
    const cell = side >> 1
    const [here, there] = [field[cell]!, field[cell + (upright ? SIZE : 1)]!]
    const share = here / (here - there)
    const [row, column] = [Math.floor(cell / SIZE), cell % SIZE]
    return {
      x: (column - PAD + 0.5 + (upright ? 0 : share)) * CELL,
      y: (row - PAD + 0.5 + (upright ? share : 0)) * CELL,
    }
  }
  for (let row = 0; row < SIZE - 1; row++)
    for (let column = 0; column < SIZE - 1; column++) {
      const cell = row * SIZE + column
      const corners = [cell, cell + 1, cell + SIZE + 1, cell + SIZE].map((at) => field[at]! > 0)
      if (corners.every(Boolean) || !corners.some(Boolean)) continue
      const sides = [cell * 2, (cell + 1) * 2 + 1, (cell + SIZE) * 2, cell * 2 + 1]
      corners.forEach((above, corner) => {
        // Walking around the cell, the border goes in where the field rises and comes out where it falls.
        if (above || !corners[(corner + 1) % 4]) return
        let out = (corner + 1) % 4
        while (corners[(out + 1) % 4]) out = (out + 1) % 4
        next.set(sides[corner]!, sides[out]!)
      })
    }
  const rings: MapPoint[][] = []
  while (next.size) {
    const ring: MapPoint[] = []
    let side = next.keys().next().value as number
    while (next.has(side)) {
      ring.push(spot(side))
      const to = next.get(side)!
      next.delete(side)
      side = to
    }
    rings.push(ring)
  }
  return rings
}

/** Settles grounds among each other, in the order they are given. */
export function settle(claims: readonly Claim[]): Territory[] {
  const owner = new Int16Array(SIZE * SIZE).fill(-1)
  const order = claims.map((_, index) => index).sort((a, b) => rank(claims[b]!) - rank(claims[a]!))
  for (const index of order) cover(claims[index]!.outline, (cell) => (owner[cell] = index))
  spread(owner)

  // Softened, the shares of the grounds change into each other bit by bit; the border runs where two are even.
  const shares = Array.from({ length: claims.length + 1 }, (_, index) =>
    soften(Float32Array.from(owner, (own) => (own === index - 1 ? 1 : 0))),
  )
  const [most, second] = [new Float32Array(owner.length), new Float32Array(owner.length)]
  for (const share of shares)
    share.forEach((value, cell) => {
      if (value > most[cell]!) {
        second[cell] = most[cell]!
        most[cell] = value
      } else if (value > second[cell]!) second[cell] = value
    })
  return claims.map((_, index) => {
    const share = shares[index + 1]!
    const lead = share.map((value, cell) => value - (value === most[cell] ? second[cell]! : most[cell]!))
    const depth = new Float32Array(CELLS * CELLS)
    for (let row = 0; row < CELLS; row++)
      for (let column = 0; column < CELLS; column++)
        depth[row * CELLS + column] = Math.max(0, lead[(row + PAD) * SIZE + column + PAD]!)
    return { rings: borders(lead).filter((ring) => ring.length > SPECK), depth }
  })
}
