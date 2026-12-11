import type { ArcanaPiece } from "@aov/ui/lib/arcana-page"
import { ITEM_STATS, formatItemStatValue } from "@aov/ui/lib/item-description"

/**
 * What an arcana page gives in all, as the game's "basic arcana stats" panel lists it: every stat of every piece added
 * up. The Wiki's Build page, the hero page's recommended builds and Admin's review of builds read the same totals.
 */

/** A stat an arcana gives, or the total of one over a page, as the warehouse keeps it. */
export type ArcanaStat = { key: string; value: number; unit: string | null }

/** The stats of an arcana, by the same key as the pieces; undefined while the arcana is unknown. */
export type ArcanaStatsOf = (id: string) => readonly ArcanaStat[] | undefined

const STAT_ORDER = ITEM_STATS.map((stat) => stat.code)

const isPercent = (unit: string | null) => unit === "%" || unit === "PERCENT"

/** The page's stats added up, one line per stat and unit, in the order the shared stat list gives them. */
export function arcanaPageTotals(page: readonly ArcanaPiece[], statsOf: ArcanaStatsOf): ArcanaStat[] {
  const totals = new Map<string, ArcanaStat>()
  for (const piece of page) {
    for (const stat of statsOf(piece.id) ?? []) {
      const unit = isPercent(stat.unit) ? "%" : stat.unit
      const id = `${stat.key}|${unit ?? ""}`
      const total = totals.get(id) ?? { key: stat.key, unit, value: 0 }
      totals.set(id, { ...total, value: total.value + stat.value * piece.count })
    }
  }
  const rank = (key: string) => (STAT_ORDER.includes(key) ? STAT_ORDER.indexOf(key) : STAT_ORDER.length)
  return [...totals.values()]
    .map((total) => ({ ...total, value: Math.round(total.value * 1000) / 1000 }))
    .sort((a, b) => rank(a.key) - rank(b.key) || a.key.localeCompare(b.key) || (a.unit ? 1 : 0) - (b.unit ? 1 : 0))
}

/** A total's figure as the game writes it, such as "+27.1" or "+10%", whatever the reader's locale. */
export const formatArcanaTotal = (total: ArcanaStat) =>
  formatItemStatValue({ value: total.value, percent: isPercent(total.unit) })

/**
 * The page's level, the number the game shows in the ring before a page: each piece counts its tier, so a page of
 * thirty tier III pieces is level 90. An arcana of unknown tier counts nothing.
 */
export const arcanaPageLevel = (page: readonly ArcanaPiece[], tierOf: (id: string) => number | null | undefined) =>
  page.reduce((level, piece) => level + (tierOf(piece.id) ?? 0) * piece.count, 0)
