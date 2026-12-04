import type { PrizeLine } from "./competition.ts"

/** Lanes a lineup award names, one player each. */
export const LINEUP_ROLES = 5

/** The first and last place a line pays, such as [5, 6] for "5-6"; null for an award or a place that does not read. */
export function placeSpan(place?: string | null): [number, number] | null {
  const found = place?.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/)
  if (!found) return null
  const first = Number(found[1])
  const last = Number(found[2] ?? found[1])
  return first >= 1 && last >= first ? [first, last] : null
}

/** How many times a line is paid: once a place of its range, once a role of an award paid per role, else once. */
export function prizeTimes(line: PrizeLine): number | null {
  const span = placeSpan(line.place)
  if (span) return span[1] - span[0] + 1
  if (line.each === "ROLE") return LINEUP_ROLES
  if (line.each === "PLAYER") return null
  return 1
}

/**
 * The money the lines pay in all, and whether that is all of it: an award paid to each of its players, whose number
 * the line does not say, is left out of the sum.
 */
export function prizeTotal(lines: PrizeLine[]) {
  let sum = 0
  let whole = true
  for (const line of lines) {
    const times = prizeTimes(line)
    if (times == null) whole = false
    else sum += times * line.amount
  }
  return { sum, whole }
}

/** The places in place order, then the awards as listed. */
export function prizeOrder(lines: PrizeLine[]) {
  const places = lines
    .filter((line) => placeSpan(line.place))
    .sort((a, b) => placeSpan(a.place)![0] - placeSpan(b.place)![0])
  return { places, awards: lines.filter((line) => !placeSpan(line.place)) }
}
