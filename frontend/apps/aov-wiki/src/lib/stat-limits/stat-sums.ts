import type { LimitLine, Words } from "./stat-limits.ts"

/** One question on how the figures of a stat add up, with its answer. */
export interface StatSum {
  id: string
  title: Words
  lines: readonly LimitLine[]
}

export const STAT_SUMS: readonly StatSum[] = []
