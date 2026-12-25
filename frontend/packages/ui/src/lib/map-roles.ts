// Where the roles of a battlefield map play and the way each takes there from the blue base. A role of a lane has one
// place; one that roams may have several, of which its player picks one. No React and no DOM.

import { alongPath, inside, isWalked, terrainOf, type MapContent, type MapLane, type MapPoint } from "./battle-map.ts"
import { lengthOf, nearest } from "./map-waves.ts"

export interface RoleSpot {
  place: MapPoint
  /** From the base to the place. */
  way: MapPoint[]
}
export interface Role {
  lane: MapLane
  /** More than one where the player chooses. */
  spots: RoleSpot[]
}

/** Which half of the map a place lies in, told apart by the middle lane. */
export const halfOf = ({ x, y }: MapPoint): "caesar" | "dragon" => (x + y < 100 ? "caesar" : "dragon")

/** Cells along a side of the map that a roaming role finds its way over. */
const CELLS = 100
/** How wide the wall around the map and a tower stand, how near a wall nobody walks, and from how near on a wall is given a wide berth. */
const FRAME = 1.5
const TOWER = 1.4
const TOUCH = 0.8
const BERTH = 3
/** How much longer than a free step one right beside a wall counts. */
const SHY = 2
/** How often the steps of a way are evened out into a curve. */
const EVENING = 14

/** How far a point is from an outline; 0 inside. */
function gapTo(point: MapPoint, outline: readonly MapPoint[]) {
  if (inside(point, outline)) return 0
  return Math.min(
    ...outline.map((from, index) => {
      const to = outline[(index + 1) % outline.length]!
      const [dx, dy] = [to.x - from.x, to.y - from.y]
      const share = ((point.x - from.x) * dx + (point.y - from.y) * dy) / (dx * dx + dy * dy || 1)
      const along = Math.max(0, Math.min(1, share))
      return Math.hypot(point.x - from.x - along * dx, point.y - from.y - along * dy)
    }),
  )
}

const cellAt = ({ x, y }: MapPoint) => {
  const step = (value: number) => Math.max(0, Math.min(CELLS - 1, Math.floor((value * CELLS) / 100)))
  return step(y) * CELLS + step(x)
}
const middleOf = (cell: number): MapPoint => ({
  x: ((cell % CELLS) + 0.5) * (100 / CELLS),
  y: (Math.floor(cell / CELLS) + 0.5) * (100 / CELLS),
})

/** What a step over each cell costs: more the nearer a wall or a tower is, and no way through one. */
function footing(content: Pick<MapContent, "objects" | "terrain">) {
  const gaps = Float32Array.from({ length: CELLS * CELLS }, (_, cell) => {
    const { x, y } = middleOf(cell)
    return Math.max(0, Math.min(BERTH, Math.min(x, y, 100 - x, 100 - y) - FRAME))
  })
  const near = (left: number, top: number, right: number, bottom: number, gap: (point: MapPoint) => number) => {
    for (let y = Math.max(0, top - BERTH); y <= Math.min(99.9, bottom + BERTH); y += 100 / CELLS)
      for (let x = Math.max(0, left - BERTH); x <= Math.min(99.9, right + BERTH); x += 100 / CELLS) {
        const cell = cellAt({ x, y })
        gaps[cell] = Math.min(gaps[cell]!, gap(middleOf(cell)))
      }
  }
  for (const { outline } of terrainOf(content, "WALL")) {
    const [across, down] = [outline.map(({ x }) => x), outline.map(({ y }) => y)]
    near(Math.min(...across), Math.min(...down), Math.max(...across), Math.max(...down), (point) =>
      gapTo(point, outline),
    )
  }
  for (const { x, y } of content.objects.filter(({ glyph }) => glyph === "TOWER").flatMap((tower) => tower.positions))
    near(x, y, x, y, (point) => Math.max(0, Math.hypot(point.x - x, point.y - y) - TOWER))
  return gaps.map((gap) => (gap < TOUCH ? Infinity : 1 + (SHY * (BERTH - gap)) / BERTH))
}

/** The best way from one place to every cell, as the cell each is reached from. */
function spread(cost: Float32Array, from: number) {
  const reached = new Float32Array(cost.length).fill(Infinity)
  const before = new Int32Array(cost.length).fill(-1)
  reached[from] = 0
  let edge = new Set([from])
  while (edge.size) {
    const next = new Set<number>()
    for (const cell of edge) {
      const [column, row] = [cell % CELLS, Math.floor(cell / CELLS)]
      for (let down = -1; down <= 1; down++)
        for (let right = -1; right <= 1; right++) {
          const [x, y] = [column + right, row + down]
          if (x < 0 || y < 0 || x >= CELLS || y >= CELLS) continue
          const other = y * CELLS + x
          const far = reached[cell]! + cost[other]! * Math.hypot(right, down)
          if (far >= reached[other]! - 1e-4) continue
          reached[other] = far
          before[other] = cell
          next.add(other)
        }
    }
    edge = next
  }
  return before
}

/** Steps between the middles of cells as a curve with the same ends. */
function smooth(steps: readonly MapPoint[]) {
  let line = [...steps]
  for (let pass = 0; pass < EVENING; pass++)
    line = line.map((point, index) => {
      const [last, next] = [line[index - 1], line[index + 1]]
      if (!last || !next) return point
      return { x: (last.x + 2 * point.x + next.x) / 4, y: (last.y + 2 * point.y + next.y) / 4 }
    })
  return line
}

/** Finds the way from the blue base around walls and towers; straight there where a map shows no way. */
function guide(content: Pick<MapContent, "objects" | "terrain">) {
  const bases = content.objects.filter(({ glyph }) => glyph === "BASE").flatMap(({ positions }) => positions)
  const base = bases.find(({ side }) => side === "BLUE")
  if (!base) return (place: MapPoint) => [place]
  const home = { x: base.x, y: base.y }
  const before = spread(footing(content), cellAt(home))
  return (place: MapPoint) => {
    const steps: MapPoint[] = []
    for (let cell = before[cellAt(place)]!; cell >= 0; cell = before[cell]!) steps.unshift(middleOf(cell))
    return smooth([home, ...steps.slice(1), place])
  }
}

/** The part of a lane from the base to the place of its role, which stands on the lane's line. */
function alongLane({ path, positions }: MapLane): MapPoint[] {
  const { at } = nearest(path, positions[0] ?? alongPath(path, 0.3))
  const steps = Math.max(2, Math.ceil(at / 2))
  const share = at / lengthOf(path)
  return Array.from({ length: steps + 1 }, (_, step) => alongPath(path, (share * step) / steps))
}

/** The roles of a map with their places, in the order of its lanes. */
export function rolesOf(content: Pick<MapContent, "lanes" | "objects" | "terrain">): Role[] {
  const wayTo = guide(content)
  return content.lanes.map((lane) => {
    const ways = isWalked(lane) ? [alongLane(lane)] : lane.positions.map(({ x, y }) => wayTo({ x, y }))
    return { lane, spots: ways.map((way) => ({ place: way.at(-1)!, way })) }
  })
}

/** A way as the board lights it. */
export interface LitWay {
  way: readonly MapPoint[]
  /** Leads to a place the player could take in place of the picked one. */
  other: boolean
}

/** The ways of a role with one of its places picked, or all alike. */
export const litWays = ({ spots }: Role, picked?: number): LitWay[] =>
  spots.map(({ way }, index) => ({ way, other: picked != null && index !== picked }))
