import type { WarehouseStat } from "../../lib/warehouse-types"

/** One stat line of an arcana as a version left it, with what the line was before that version when it changed. */
export type ArcanaStatShift = {
  stat: WarehouseStat
  /** The figure before the version; set only when the version changed it. */
  was?: number
  /** The version gave the arcana this stat, as when it swaps one stat for another. */
  added?: boolean
  /** The version took this stat off the arcana; `stat` holds the figure it had. */
  removed?: boolean
}

/**
 * The stat lines of an arcana now, each with its figure before the version when that differs. A stat the version took
 * off stays as a line of its own, right above the stat that replaced it, so a swap reads as one step. Without the
 * arcana as it was before, the lines are the stats alone.
 */
export function arcanaStatShifts(
  now: readonly WarehouseStat[],
  before: readonly WarehouseStat[] | undefined,
): ArcanaStatShift[] {
  if (!before) return now.map((stat) => ({ stat }))

  const earlier = new Map(before.map((stat) => [stat.key, stat]))
  const lines = now.map((stat): ArcanaStatShift => {
    const was = earlier.get(stat.key)
    if (!was) return { stat, added: true }
    return was.value === stat.value ? { stat } : { stat, was: was.value }
  })
  const kept = new Set(now.map((stat) => stat.key))
  const removed = before.filter((stat) => !kept.has(stat.key)).map((stat): ArcanaStatShift => ({ stat, removed: true }))
  const firstAdded = lines.findIndex((line) => line.added)
  return firstAdded < 0
    ? [...lines, ...removed]
    : [...lines.slice(0, firstAdded), ...removed, ...lines.slice(firstAdded)]
}

/** Whether a changed line now gives more or less than before; a stat that came or went has no direction. */
export function arcanaShiftTone(line: ArcanaStatShift): "up" | "down" | undefined {
  if (line.was === undefined) return undefined
  return line.stat.value > line.was ? "up" : "down"
}

/**
 * The changed arcana a page leaves to the line of its folded lower tiers: those below the top tier, once the top tier
 * changed too. A version changes an arcana in every tier at once, and the top tier is the one builds use.
 */
export function lowerTierChanges(arcana: readonly { id: string; tier: number; changed: boolean }[]): Set<string> {
  const top = Math.max(...arcana.map((entry) => entry.tier))
  if (!arcana.some((entry) => entry.changed && entry.tier === top)) return new Set()
  return new Set(arcana.filter((entry) => entry.changed && entry.tier < top).map((entry) => entry.id))
}
