/**
 * Where the names on the battlefield board go (map-board.tsx). A big monster's name sits under its marker, a note of the
 * match beside what it points at; each name takes the place that covers the fewest markers and names already placed, so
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
)

/** What one square pixel of a name costs over a marker, over another name and off the board. */
const OVER_MARKER = 3
const OVER_NAME = 8
const OFF_BOARD = 10

/** Space between a marker and its name. */
const GAP = 3

interface Candidate {
  box: Box
  /** What the place costs before anything it covers: how far it is from where the name belongs. */
  cost: number
}

/**
 * The top left corner of each name, by id. Names are placed in the given order, each over the markers and the names
 * before it.
 */
export function placeLabels(board: Box, markers: readonly Box[], labels: readonly LabelSpec[]): Map<string, Point> {
  const placed: Box[] = []
  const corners = new Map<string, Point>()
  for (const label of labels) {
    let best: Box | null = null
    let bestCost = Infinity
    for (const { box, cost } of candidates(label)) {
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
function candidates(label: LabelSpec): Candidate[] {
  return label.kind === "marker" ? besideMarker(label) : besideRing(label)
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

/** The area two boxes share. */
function overlap(a: Box, b: Box) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return width > 0 && height > 0 ? width * height : 0
}

const covered = (box: Box, others: readonly Box[]) => others.reduce((total, other) => total + overlap(box, other), 0)
