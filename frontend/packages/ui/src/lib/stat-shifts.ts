/** One stat line as a version left it, with what the line was before that version when it changed. */
export type StatShift<S extends { value: number }> = {
  stat: S
  /** The figure before the version; set only when the version changed it. */
  was?: number
  /** The version gave this stat, as when it swaps one stat for another. */
  added?: boolean
  /** The version took this stat off; `stat` holds the figure it had. */
  removed?: boolean
}

/**
 * The stat lines now, each with its figure before the version when that differs. A stat the version took off stays as a
 * line of its own, right above the stat that replaced it, so a swap reads as one step. Without what was there before,
 * the lines are the stats alone. `idOf` tells which line of one version is which line of the other.
 */
export function statShifts<S extends { value: number }>(
  now: readonly S[],
  before: readonly S[] | undefined,
  idOf: (stat: S) => string,
): StatShift<S>[] {
  if (!before) return now.map((stat) => ({ stat }))

  const earlier = new Map(before.map((stat) => [idOf(stat), stat]))
  const lines = now.map((stat): StatShift<S> => {
    const was = earlier.get(idOf(stat))
    if (!was) return { stat, added: true }
    return was.value === stat.value ? { stat } : { stat, was: was.value }
  })
  const kept = new Set(now.map(idOf))
  const removed = before.filter((stat) => !kept.has(idOf(stat))).map((stat): StatShift<S> => ({ stat, removed: true }))
  const firstAdded = lines.findIndex((line) => line.added)
  return firstAdded < 0
    ? [...lines, ...removed]
    : [...lines.slice(0, firstAdded), ...removed, ...lines.slice(firstAdded)]
}

/** Whether a changed line now gives more or less than before; a stat that came or went has no direction. */
export function shiftTone(line: StatShift<{ value: number }>): "up" | "down" | undefined {
  if (line.was === undefined) return undefined
  return line.stat.value > line.was ? "up" : "down"
}
