import { statShifts } from "@aov/ui/lib/stat-shifts"
import type { WarehouseStat } from "../../lib/warehouse-types"

/** The stat lines of an arcana now, each with its figure before the version when that differs. */
export const arcanaStatShifts = (now: readonly WarehouseStat[], before: readonly WarehouseStat[] | undefined) =>
  statShifts(now, before, (stat) => stat.key)

/**
 * The changed arcana a page leaves to the line of its folded lower tiers: those below the top tier, once the top tier
 * changed too. A version changes an arcana in every tier at once, and the top tier is the one builds use.
 */
export function lowerTierChanges(arcana: readonly { id: string; tier: number; changed: boolean }[]): Set<string> {
  const top = Math.max(...arcana.map((entry) => entry.tier))
  if (!arcana.some((entry) => entry.changed && entry.tier === top)) return new Set()
  return new Set(arcana.filter((entry) => entry.changed && entry.tier < top).map((entry) => entry.id))
}
