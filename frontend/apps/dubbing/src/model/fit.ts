// Whether a spoken line fits the time its original had. dubbing/dub/fit.py says the same.
import type { Line } from "./project"

const GAP = 0.12
/** The fastest pace ever used. A line that is still too long is cut where the next one starts. */
export const LIMIT = 1.25
/** Up to here a faster line still sounds natural, so nothing is said about it. */
export const EASY = 1.12

/** Seconds a line may take: up to the next line, not just to where the original stopped. */
export function slot(lines: Line[], index: number, total: number) {
  const next = lines[index + 1]
  return Math.max(0.2, (next ? next.start - GAP : total) - lines[index]!.start)
}

export function pace(duration: number, room: number) {
  return Math.round(Math.min(LIMIT, Math.max(1, duration / room)) * 1000) / 1000
}
