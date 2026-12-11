/** How far, in letters, the swell around the pointer reaches. */
export const SWELL_REACH = 2.5

/**
 * Where a height in the letter column falls along its letters, as a fractional place: 2.4 is two fifths down the third
 * letter. `firstTop` is the first letter's top and `step` the height of one letter, both in the column's own layout,
 * which the swell does not move. A height above or below the letters keeps to the first or the last one.
 */
export function placeOnRail(y: number, firstTop: number, step: number, count: number) {
  if (count <= 0 || step <= 0) return 0
  return Math.min(count - 0.001, Math.max(0, (y - firstTop) / step))
}

/** How much the letter at `index` swells, from 0 to 1, with the pointer at the fractional place `at`. */
export function swellOf(index: number, at: number | undefined) {
  if (at === undefined) return 0
  return Math.max(0, 1 - Math.abs(index + 0.5 - at) / SWELL_REACH)
}
