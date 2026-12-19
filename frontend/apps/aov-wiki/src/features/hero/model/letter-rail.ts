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

/** The most steps the light takes across a run the rail lands on, so a long run is lit as quickly as a short one. */
export const ARRIVAL_STEP_LIMIT = 8

/**
 * When each card of a run the rail lands on lights up, as a count of steps after its index card (the first): one card
 * after the next, the steps spread over at most `ARRIVAL_STEP_LIMIT`, so the light runs through the whole run in the
 * same time however many heroes it holds.
 */
export function arrivalSteps(count: number) {
  if (count <= 0) return []
  const last = count - 1
  if (last <= ARRIVAL_STEP_LIMIT) return Array.from({ length: count }, (_, index) => index)
  return Array.from({ length: count }, (_, index) => Math.round((index * ARRIVAL_STEP_LIMIT) / last))
}
