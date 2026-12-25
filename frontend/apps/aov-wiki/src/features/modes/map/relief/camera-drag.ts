// What a hand over the relief map means, the way it does on the maps people know. No React and no DOM.

import type { ScreenPoint } from "./relief-view"

export type DragTool = "turn" | "move"

/** Closer than this there is map outside the picture, so a drag can move it. */
export const CLOSE = 1.15

/**
 * What the mouse or one finger does. The whole map can only turn. Closer, a drag does what the chosen tool says, and a
 * held key or the right button always turns.
 */
export const dragOf = ({ zoom, tool, held }: { zoom: number; tool: DragTool; held: boolean }): DragTool =>
  held || zoom <= CLOSE ? "turn" : tool

/** Two fingers on the glass, in pixels. */
export type Pair = readonly [ScreenPoint, ScreenPoint]
/** Sliding up or down together tilts the map; anything else brings it closer, turns and moves it. */
export type PairMeans = "tilt" | "pinch"

/** How far a finger goes before two of them mean something, in pixels. */
const MEANT = 8
/** How far the line between two fingers turns before the map turns with it, in degrees: nobody pinches quite straight. */
const TWIST = 9

export const apart = ([a, b]: Pair) => Math.hypot(b.x - a.x, b.y - a.y)
export const halfway = ([a, b]: Pair): ScreenPoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

/** How far the line between two fingers has turned, in degrees and the short way round. */
export function twistOf(from: Pair, to: Pair) {
  const way = ([a, b]: Pair) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
  return ((((way(to) - way(from) + 180) % 360) + 360) % 360) - 180
}
export const isTwist = (from: Pair, to: Pair) => Math.abs(twistOf(from, to)) > TWIST

/** What two fingers mean by now, or null while they have hardly moved. */
export function pairMeans(from: Pair, to: Pair): PairMeans | null {
  const steps = to.map((at, index) => ({ x: at.x - from[index]!.x, y: at.y - from[index]!.y }))
  const far = Math.max(...steps.map(({ x, y }) => Math.hypot(x, y)))
  if (far < MEANT) return null
  const sideBySide = Math.abs(from[1].x - from[0].x) > Math.abs(from[1].y - from[0].y)
  if (!sideBySide || !steps.every(({ x, y }) => Math.abs(y) >= Math.abs(x))) return "pinch"
  const [a, b] = steps.map(({ y }) => y) as [number, number]
  // One finger reports before the other, so one that has only just gone up or down may still get company.
  if (Math.min(Math.abs(a), Math.abs(b)) < 2 && far < MEANT * 3) return null
  return a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) > far * 0.3 ? "tilt" : "pinch"
}
