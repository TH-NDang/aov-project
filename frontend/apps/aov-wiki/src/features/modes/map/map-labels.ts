/**
 * Where the names on the battlefield board go (map-board.tsx). A big monster's name sits under its marker, a note of the
 * match beside what it points at, an area's name somewhere over its area; each name takes the place that covers the fewest markers and names already placed, so
 * no name hides another one or a marker. Everything here is in pixels of the board's ground, from its top left corner.
 */

export interface Point {
  x: number
  y: number
}

export interface Box extends Point {
  width: number
  height: number
}

/** A name to place, with its measured size. */
export type LabelSpec = { id: string; width: number; height: number } & (
  | { kind: "marker"; centre: Point; radius: number }
  /** `leftward` when the note would run off the board on the right, so it opens to the left first. */
  | { kind: "callout"; centre: Point; radius: number; leftward: boolean }
  | { kind: "area"; outline: readonly Point[] }
)

/** What one square pixel of a name costs over a marker, over another name and off the board. */
const OVER_MARKER = 3
const OVER_NAME = 8
const OFF_BOARD = 10

/** Space between a marker and its name. */
const GAP = 3

/** What each pixel costs between an area's name and the middle of the area, and outside the area. */
const FROM_MIDDLE = 1.5
const OUTSIDE_AREA = 40

interface Candidate {
  box: Box
  /** What the place costs before anything it covers: how far it is from where the name belongs. */
  cost: number
}

/**
 * The top left corner of each name, by id. Names are placed in the given order, each over the markers and the names
 * before it; `step` is the spacing of the places tried over an area.
 */
export function placeLabels(
  board: Box,
  markers: readonly Box[],
  labels: readonly LabelSpec[],
  step: number,
): Map<string, Point> {
  const placed: Box[] = []
  const corners = new Map<string, Point>()
  for (const label of labels) {
    let best: Box | null = null
    let bestCost = Infinity
    for (const { box, cost } of candidates(label, Math.max(step, 1))) {
      if (cost >= bestCost) break
      const total =
        cost +
        OVER_MARKER * covered(box, markers) +
        OVER_NAME * covered(box, placed) +
        OFF_BOARD * (box.width * box.height - overlap(box, board))
      if (total < bestCost) {
        best = box
        bestCost = total
      }
    }
    if (!best) continue
    placed.push(best)
    corners.set(label.id, { x: best.x, y: best.y })
  }
  return corners
}

/** The places a name may take, cheapest first, so the search stops once a place costs more than the best found. */
function candidates(label: LabelSpec, step: number): Candidate[] {
  if (label.kind === "marker") return besideMarker(label)
  return label.kind === "callout" ? besideRing(label) : overArea(label, step)
}

/** Level with the ring on the side with room first, then lower or higher on that side, then the other side. */
function besideRing({ centre, radius, leftward, width, height }: LabelSpec & { kind: "callout" }): Candidate[] {
  const right = centre.x + radius + GAP
  const left = centre.x - radius - GAP - width
  const [first, second] = leftward ? [left, right] : [right, left]
  const level = centre.y - height / 2
  const low = centre.y
  const high = centre.y - height
  const places: [number, number, number][] = [
    [first, level, 0],
    [first, low, 20],
    [first, high, 20],
    [second, level, 60],
    [second, low, 80],
    [second, high, 80],
    [centre.x - width / 2, centre.y + radius + GAP, 100],
    [centre.x - width / 2, centre.y - radius - GAP - height, 100],
  ]
  return places.map(([x, y, cost]) => ({ box: { x, y, width, height }, cost }))
}

/** Below the marker first, then above, then the same shifted to one side, then beside it. */
function besideMarker({ centre, radius, width, height }: LabelSpec & { kind: "marker" }): Candidate[] {
  const middle = centre.x - width / 2
  const below = centre.y + radius + GAP
  const above = centre.y - radius - GAP - height
  const shift = Math.max(0, width / 2 - radius)
  const places: [number, number, number][] = [
    [middle, below, 0],
    [middle, above, 40],
    [middle - shift, below, 60],
    [middle + shift, below, 60],
    [middle - shift, above, 80],
    [middle + shift, above, 80],
    [centre.x + radius + GAP, centre.y - height / 2, 100],
    [centre.x - radius - GAP - width, centre.y - height / 2, 100],
  ]
  return places.map(([x, y, cost]) => ({ box: { x, y, width, height }, cost }))
}

/** Centred on points of a grid over the area and a little around it, nearest the middle first. */
function overArea({ outline, width, height }: LabelSpec & { kind: "area" }, step: number): Candidate[] {
  if (outline.length < 3) return []
  const middle = centreOf(outline)
  const xs = outline.map((point) => point.x)
  const ys = outline.map((point) => point.y)
  const reach = Math.max(width, height) / 2
  const found: Candidate[] = []
  for (let y = Math.min(...ys) - reach; y <= Math.max(...ys) + reach; y += step)
    for (let x = Math.min(...xs) - reach; x <= Math.max(...xs) + reach; x += step) {
      const point = { x, y }
      const outside = inside(point, outline) ? 0 : distanceTo(point, outline)
      found.push({
        box: { x: x - width / 2, y: y - height / 2, width, height },
        cost: FROM_MIDDLE * Math.hypot(x - middle.x, y - middle.y) + OUTSIDE_AREA * outside,
      })
    }
  return found.sort((a, b) => a.cost - b.cost)
}

/** The average of an outline's corners. */
function centreOf(outline: readonly Point[]): Point {
  const sum = outline.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), { x: 0, y: 0 })
  return { x: sum.x / outline.length, y: sum.y / outline.length }
}

/** The area two boxes share. */
function overlap(a: Box, b: Box) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return width > 0 && height > 0 ? width * height : 0
}

const covered = (box: Box, others: readonly Box[]) => others.reduce((total, other) => total + overlap(box, other), 0)

function inside(point: Point, outline: readonly Point[]) {
  let within = false
  for (let index = 0, previous = outline.length - 1; index < outline.length; previous = index++) {
    const a = outline[index]!
    const b = outline[previous]!
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x)
      within = !within
  }
  return within
}

function distanceTo(point: Point, outline: readonly Point[]) {
  let nearest = Infinity
  for (let index = 0; index < outline.length; index++) {
    const a = outline[index]!
    const b = outline[(index + 1) % outline.length]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const length = dx * dx + dy * dy
    const share = length ? Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length)) : 0
    nearest = Math.min(nearest, Math.hypot(point.x - (a.x + share * dx), point.y - (a.y + share * dy)))
  }
  return nearest
}
