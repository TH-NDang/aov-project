// The ground of the relief map as triangles: heights read from the map's data, how steep each point is and whether the
// first picture's camera saw it. No DOM and no drawing, so it runs under `node --test`.

import type { MapRelief } from "@aov/ui/lib/battle-map"

/** The heights of a relief, read once. */
export interface Heights {
  size: number
  margin: number
  values: Float32Array
}

/** Reads the heights of a relief; null when the data is not one byte for every point of the grid. */
export function readHeights(relief: MapRelief): Heights | null {
  let bytes: string
  try {
    bytes = atob(relief.heights)
  } catch {
    return null
  }
  if (relief.size < 2 || bytes.length !== relief.size * relief.size) return null
  const values = new Float32Array(bytes.length)
  const step = (relief.high - relief.low) / 255
  for (let index = 0; index < bytes.length; index++) values[index] = relief.low + bytes.charCodeAt(index) * step
  return { size: relief.size, margin: relief.margin, values }
}

/** The height of the ground at a place, read between the points of the grid. */
export function heightAt({ size, margin, values }: Heights, x: number, y: number) {
  const step = (100 + 2 * margin) / size
  const across = Math.min(size - 1, Math.max(0, (x + margin) / step - 0.5))
  const down = Math.min(size - 1, Math.max(0, (y + margin) / step - 0.5))
  const left = Math.min(size - 2, Math.floor(across))
  const top = Math.min(size - 2, Math.floor(down))
  const u = across - left
  const v = down - top
  const at = top * size + left
  const above = values[at]! * (1 - u) + values[at + 1]! * u
  const below = values[at + size]! * (1 - u) + values[at + size + 1]! * u
  return above * (1 - v) + below * v
}

/**
 * The heights without what stands on the map: a painted tower rises from the ground so its picture does too, but under a
 * tower of its own the ground lies flat. `spots` are the feet, each as far as `wide` reaches.
 */
export function levelled(heights: Heights, spots: readonly { x: number; y: number; wide: number }[]): Heights {
  const { size, margin } = heights
  const step = (100 + 2 * margin) / size
  const values = heights.values.slice()
  const index = (value: number) => Math.min(size - 1, Math.max(0, Math.round((value + margin) / step - 0.5)))
  for (const { x, y, wide } of spots)
    for (let row = index(y - wide); row <= index(y + wide); row++)
      for (let column = index(x - wide); column <= index(x + wide); column++)
        if (Math.hypot((column + 0.5) * step - margin - x, (row + 0.5) * step - margin - y) <= wide)
          values[row * size + column] = Math.min(values[row * size + column]!, 0)
  return { ...heights, values }
}

export interface Ground {
  /** x, y and height of every point. */
  points: Float32Array
  /** For every point the share of the second picture: 1 where the first camera looked at its back or not at all. */
  hidden: Float32Array
  triangles: Uint32Array
}

/**
 * The way from a point of the map to a camera, upwards. A camera is the one point its matrix takes to nothing, here with
 * its fourth number, so one that looks from endlessly far away works too.
 */
export function towards(camera: readonly number[]): (x: number, y: number, z: number) => [number, number, number] {
  const [a, b, c, d, e, f, g, h, i, j, k, l] = camera as number[]
  const det = (m: number[]) =>
    m[0]! * (m[4]! * m[8]! - m[5]! * m[7]!) -
    m[1]! * (m[3]! * m[8]! - m[5]! * m[6]!) +
    m[2]! * (m[3]! * m[7]! - m[4]! * m[6]!)
  const stand = [
    -det([d!, b!, c!, h!, f!, g!, l!, j!, k!]),
    -det([a!, d!, c!, e!, h!, g!, i!, l!, k!]),
    -det([a!, b!, d!, e!, f!, h!, i!, j!, l!]),
  ]
  const near = det([a!, b!, c!, e!, f!, g!, i!, j!, k!])
  return (x, y, z) => {
    const way: [number, number, number] = [stand[0]! - x * near, stand[1]! - y * near, stand[2]! - z * near]
    const long = Math.hypot(...way) * (way[2] < 0 ? -1 : 1) || 1
    return [way[0] / long, way[1] / long, way[2] / long]
  }
}

/** How far a shadow of the camera's look is followed, in points of the grid: the highest rock hides no more ground. */
const REACH = 26

/**
 * The triangles of the ground, and for every point how much of it the first camera missed. A point is missed when it
 * faces away from the camera or when higher ground stands between the two.
 */
export function buildGround(heights: Heights, camera: readonly number[]): Ground {
  const { size, margin, values } = heights
  const step = (100 + 2 * margin) / size
  const count = size * size
  const points = new Float32Array(count * 3)
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      const at = row * size + column
      points[at * 3] = (column + 0.5) * step - margin
      points[at * 3 + 1] = (row + 0.5) * step - margin
      points[at * 3 + 2] = values[at]!
    }

  const wayTo = towards(camera)
  const raw = new Float32Array(count)
  for (let row = 1; row < size - 1; row++)
    for (let column = 1; column < size - 1; column++) {
      const at = row * size + column
      const z = values[at]!
      const [dx, dy, dz] = wayTo(points[at * 3]!, points[at * 3 + 1]!, z)
      const flat = Math.hypot(dx, dy) || 1e-6
      const rise = dz / flat
      // The slope along the way to the camera: ground that climbs towards it faces away from it.
      const slopeX = (values[at + 1]! - values[at - 1]!) / (2 * step)
      const slopeY = (values[at + size]! - values[at - size]!) / (2 * step)
      const climb = (slopeX * dx + slopeY * dy) / flat
      let missed = Math.min(1, Math.max(0, (climb / rise - 0.25) / 0.6))
      const ux = dx / flat
      const uy = dy / flat
      for (let far = 1; far <= REACH && missed < 1; far++) {
        const c = Math.round(column + ux * far)
        const r = Math.round(row + uy * far)
        if (c < 0 || r < 0 || c >= size || r >= size) break
        const over = values[r * size + c]! - (z + rise * far * step)
        if (over > 0) missed = Math.max(missed, Math.min(1, over / 0.3))
      }
      raw[at] = missed
    }

  // Softened, so the change from one picture to the other does not draw a line.
  const hidden = new Float32Array(count)
  for (let row = 1; row < size - 1; row++)
    for (let column = 1; column < size - 1; column++) {
      const at = row * size + column
      hidden[at] =
        (raw[at]! * 4 +
          (raw[at - 1]! + raw[at + 1]! + raw[at - size]! + raw[at + size]!) * 2 +
          raw[at - size - 1]! +
          raw[at - size + 1]! +
          raw[at + size - 1]! +
          raw[at + size + 1]!) /
        16
    }

  const triangles = new Uint32Array((size - 1) * (size - 1) * 6)
  let next = 0
  for (let row = 0; row < size - 1; row++)
    for (let column = 0; column < size - 1; column++) {
      const a = row * size + column
      const b = a + 1
      const c = a + size
      const d = c + 1
      // Split along the flatter way, so the edge of a rock is a line and not a saw.
      const corners =
        Math.abs(values[a]! - values[d]!) < Math.abs(values[b]! - values[c]!) ? [a, c, d, a, d, b] : [a, c, b, b, c, d]
      triangles.set(corners, next)
      next += 6
    }
  return { points, hidden, triangles }
}
