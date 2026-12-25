// The camera over the relief map: where it stands for a view, what it sees and how it moves between two views. No DOM
// and no drawing, so it runs under `node --test`.

import type { MapPoint } from "@aov/ui/lib/battle-map"

/** Where the reader looks from. */
export interface ReliefView {
  /** Degrees round the map, 0 with the blue base at the bottom left. */
  turn: number
  /** Degrees down from the horizon: 90 looks straight down. */
  tilt: number
  /** 1 shows the whole map, 2 half of it. */
  zoom: number
  /** The place in the middle of the picture once closer than the whole map. */
  x: number
  y: number
  /** How far the picture is moved to the right, as a share of its width, to make room for a card beside a place. */
  aside: number
  /** The share of the picture that something covers at its foot: the whole map stands clear above it. */
  below: number
}

/** A 4 by 4 matrix, row by row. */
export type Matrix = readonly number[]

/** A place in the picture, 0 to 1 across and down. */
export interface ScreenPoint {
  x: number
  y: number
}

/** The upright angle of the lens. Narrow, so far towers are not much smaller than near ones. */
const LENS = 26

export const TILT = { min: 30, max: 90 } as const
export const ZOOM = { min: 1, max: 5 } as const
/** The most the picture moves aside for a card, as a share of its width. */
const ASIDE = 0.12
/** The most of the picture that is kept free at its foot. */
const BELOW = 0.5

/** Room kept free around the whole map, as a share of the picture: names and pins stand up over its far edge. */
const EDGE = { side: 0.02, top: 0.07, bottom: 0.03 } as const

const RAD = Math.PI / 180

type Vector = readonly [number, number, number]
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/**
 * The matrix of a camera `distance` from a point of the ground. The map's y grows towards the reader, so the world used
 * here is (x, -y, height), which turns the usual way; the matrix itself takes (x, y, height).
 */
function matrixAt(turn: number, tilt: number, distance: number, aim: MapPoint, aspect: number): number[] {
  const round = turn * RAD
  const down = tilt * RAD
  const target: Vector = [aim.x, -aim.y, 0]
  // Which way is up on the picture is taken from the turn, so looking straight down keeps it.
  const right: Vector = [Math.cos(round), Math.sin(round), 0]
  const back: Vector = [Math.sin(round) * Math.cos(down), -Math.cos(round) * Math.cos(down), Math.sin(down)]
  const up = cross(back, right)
  const eye: Vector = [target[0] + back[0] * distance, target[1] + back[1] * distance, target[2] + back[2] * distance]
  const origin = minus([0, 0, 0], eye)
  const lens = 1 / Math.tan((LENS * RAD) / 2)
  const near = distance * 0.2
  const far = distance * 4
  const depth = (far + near) / (near - far)
  const shift = (2 * far * near) / (near - far)
  const rows = [right, up, back].map((axis) => [axis[0], -axis[1], axis[2], dot(axis, origin)])
  return [
    ...rows[0]!.map((value) => (value * lens) / aspect),
    ...rows[1]!.map((value) => value * lens),
    ...rows[2]!.map((value, index) => value * depth + (index === 3 ? shift : 0)),
    ...rows[2]!.map((value) => -value),
  ]
}

/** Where a camera stands: the one place its picture shrinks to nothing. Far overhead for a picture without perspective. */
export function eyeOf(matrix: Matrix): [number, number, number] {
  const [a, b, c] = [0, 4, 12].map((at) => [matrix[at]!, matrix[at + 1]!, matrix[at + 2]!] as const) as [
    Vector,
    Vector,
    Vector,
  ]
  const size = dot(a, cross(b, c))
  if (Math.abs(size) < 1e-12) return [50, 50, 1000]
  const [bc, ca, ab] = [cross(b, c), cross(c, a), cross(a, b)]
  const part = (axis: 0 | 1 | 2) => -(matrix[3]! * bc[axis] + matrix[7]! * ca[axis] + matrix[15]! * ab[axis]) / size
  return [part(0), part(1), part(2)]
}

/** Where a place of the map shows in the picture. */
export function project(matrix: Matrix, x: number, y: number, height = 0): ScreenPoint {
  const row = (at: number) => matrix[at]! * x + matrix[at + 1]! * y + matrix[at + 2]! * height + matrix[at + 3]!
  const w = row(12)
  return { x: (row(0) / w + 1) / 2, y: (1 - row(4) / w) / 2 }
}

/** A picture of the map: the matrix it is drawn with and its size in pixels. */
export interface Shown {
  matrix: Matrix
  width: number
  height: number
}

/** The one of some things on the map that is seen nearest to a point of the picture, no further than `reach` pixels. */
export function nearest<Thing extends MapPoint>(
  things: readonly Thing[],
  { matrix, width, height }: Shown,
  at: ScreenPoint,
  { up, reach }: { up: number; reach: number },
): Thing | undefined {
  const awayFrom = ({ x, y }: Thing) => {
    const seen = project(matrix, x, y, up)
    return Math.hypot(seen.x * width - at.x, seen.y * height - at.y)
  }
  return things
    .map((thing) => ({ thing, away: awayFrom(thing) }))
    .filter(({ away }) => away <= reach)
    .sort((a, b) => a.away - b.away)[0]?.thing
}

/** The camera's own way right (row 0) or up (row 4) over the map, one map unit long. */
export function along(matrix: Matrix, row: 0 | 4): readonly [number, number, number] {
  const [x, y, z] = [matrix[row]!, matrix[row + 1]!, matrix[row + 2]!]
  const size = Math.hypot(x, y, z)
  return [x / size, y / size, z / size]
}

/** The point straight over a spot on the screen, as far from it as a picture of that height standing there reaches. */
export function overhead(matrix: Matrix, x: number, y: number, tall: number): ScreenPoint {
  const [dx, dy, dz] = along(matrix, 4)
  return project(matrix, x + dx * tall, y + dy * tall, dz * tall)
}

/** The place of the flat ground that shows at a point of the picture, or null above the horizon. */
export function groundAt(matrix: Matrix, at: ScreenPoint): MapPoint | null {
  const u = at.x * 2 - 1
  const v = 1 - at.y * 2
  const [a, b, , c] = matrix as number[]
  const [d, e, , f] = matrix.slice(4)
  const [g, h, , i] = matrix.slice(12)
  const x1 = a! - u * g!
  const y1 = b! - u * h!
  const z1 = u * i! - c!
  const x2 = d! - v * g!
  const y2 = e! - v * h!
  const z2 = v * i! - f!
  const area = x1 * y2 - x2 * y1
  if (!area) return null
  const x = (z1 * y2 - z2 * y1) / area
  const y = (x1 * z2 - x2 * z1) / area
  return g! * x + h! * y + i! > 0 ? { x, y } : null
}

const CORNERS = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
] as const

function extent(matrix: Matrix) {
  const seen = CORNERS.map(([x, y]) => project(matrix, x, y))
  const across = seen.map((point) => point.x)
  const down = seen.map((point) => point.y)
  return { left: Math.min(...across), right: Math.max(...across), top: Math.min(...down), bottom: Math.max(...down) }
}

/** Moves what a matrix shows by a share of the picture, as a shift lens does: the shape of the map stays. */
function shifted(matrix: number[], across: number, down: number) {
  const moved = [...matrix]
  for (let column = 0; column < 4; column++) {
    moved[column] = matrix[column]! + 2 * across * matrix[12 + column]!
    moved[4 + column] = matrix[4 + column]! - 2 * down * matrix[12 + column]!
  }
  return moved
}

const MIDDLE = { x: 50, y: 50 }

/** How far the camera stands to have the whole map in the picture, over what covers its foot. */
export function fitDistance(turn: number, tilt: number, aspect: number, below = 0) {
  let near = 60
  let far = 1200
  for (let step = 0; step < 22; step++) {
    const middle = (near + far) / 2
    const box = extent(matrixAt(turn, tilt, middle, MIDDLE, aspect))
    const high = 1 - EDGE.top - EDGE.bottom - below
    const fits = box.right - box.left <= 1 - 2 * EDGE.side && box.bottom - box.top <= high && box.left > -9
    if (fits) far = middle
    else near = middle
  }
  return far
}

/** The matrix of a view in a picture `aspect` times as wide as it is high. */
export function cameraOf(view: ReliefView, aspect: number): Matrix {
  const whole = fitDistance(view.turn, view.tilt, aspect, view.below)
  // From the whole map to a closer look the aim slides from the middle to the place asked for.
  const near = Math.min(1, Math.max(0, (view.zoom - 1) / 0.35))
  const aim = { x: 50 + (view.x - 50) * near, y: 50 + (view.y - 50) * near }
  const matrix = shifted(matrixAt(view.turn, view.tilt, whole / view.zoom, aim, aspect), view.aside, 0)
  if (near >= 1) return matrix
  const box = extent(matrixAt(view.turn, view.tilt, whole, MIDDLE, aspect))
  const across = 0.5 - (box.left + box.right) / 2
  const down = (1 + EDGE.top - EDGE.bottom - view.below) / 2 - (box.top + box.bottom) / 2
  return shifted(matrix, across * (1 - near), down * (1 - near))
}

/** Keeps a view inside what the relief can show: not from under the ground, and always over the map. */
export function clampView(view: ReliefView): ReliefView {
  const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
  const half = 50 / view.zoom
  return {
    turn: ((((view.turn + 180) % 360) + 360) % 360) - 180,
    tilt: within(view.tilt, TILT.min, TILT.max),
    zoom: within(view.zoom, ZOOM.min, ZOOM.max),
    x: within(view.x, half * 0.6, 100 - half * 0.6),
    y: within(view.y, half * 0.6, 100 - half * 0.6),
    aside: within(view.aside, -ASIDE, ASIDE),
    below: within(view.below, 0, BELOW),
  }
}

/** The view that shows a place of the map at a point of the picture, looking the same way. */
export function viewWith(view: ReliefView, place: MapPoint, at: ScreenPoint, aspect: number): ReliefView {
  let next = { ...view, x: place.x, y: place.y }
  for (let step = 0; step < 4; step++) {
    const under = groundAt(cameraOf(next, aspect), at)
    if (!under) break
    next = { ...next, x: next.x + place.x - under.x, y: next.y + place.y - under.y }
  }
  return clampView(next)
}

/** A view part of the way from one to another, turning the short way round. */
export function between(from: ReliefView, to: ReliefView, share: number): ReliefView {
  const eased = share < 0.5 ? 4 * share ** 3 : 1 - (2 - 2 * share) ** 3 / 2
  const mix = (a: number, b: number) => a + (b - a) * eased
  const turn = ((((to.turn - from.turn + 180) % 360) + 360) % 360) - 180
  return {
    turn: from.turn + turn * eased,
    tilt: mix(from.tilt, to.tilt),
    // Even steps of a zoom are even shares, not even numbers.
    zoom: from.zoom * (to.zoom / from.zoom) ** eased,
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    aside: mix(from.aside, to.aside),
    below: mix(from.below, to.below),
  }
}

/**
 * The whole map as first shown: low over a wide picture, as the game's own encyclopedia looks at it, and steeper in a
 * square one, where a low look would leave half of it empty.
 */
export function homeView(aspect: number): ReliefView {
  const tilt = Math.min(66, Math.max(43, 43 + (1.75 - aspect) * 30))
  return { turn: 0, tilt, zoom: 1, x: 50, y: 50, aside: 0, below: 0 }
}

/**
 * The CSS transform that lays a square element of `side` pixels, drawn as the whole map from above, on the ground of a
 * picture. The element's top left corner is its origin.
 */
export function planeTransform(matrix: Matrix, side: number, width: number, height: number) {
  const unit = 100 / side
  const row = (at: number) => [matrix[at]! * unit, matrix[at + 1]! * unit, 0, matrix[at + 3]!]
  const w = row(12)
  const across = row(0).map((value, index) => ((value + w[index]!) / 2) * width)
  const down = row(4).map((value, index) => ((w[index]! - value) / 2) * height)
  const columns = [0, 1, 2, 3].flatMap((at) => [across[at]!, down[at]!, at === 2 ? 1 : 0, w[at]!])
  return `matrix3d(${columns.map((value) => Number(value.toPrecision(9))).join(", ")})`
}
