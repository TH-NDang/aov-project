import {
  ITEM_STAT_FILTERS,
  itemFilterStats,
  itemMatchesStatFilters,
  itemReaderContent,
} from "@aov/ui/lib/item-description"
import { warehouseText, type ArcanaContent, type ItemContent, type WarehouseKind } from "@aov/ui/lib/warehouse-content"
import type { ArmoryEntry, ArmoryScope } from "./armory-list"

/** What narrows a catalog, kept in the address. An entry has to have every stat asked for. */
interface ArmoryFilter {
  tier: string
  stats: string[]
}

/** The catalogs large enough to be narrowed by more than a name. */
export const hasFilters = (kind: WarehouseKind): kind is "items" | "arcana" => kind === "items" || kind === "arcana"

export const readArmoryFilter = (params: URLSearchParams): ArmoryFilter => ({
  tier: params.get("tier") ?? "",
  stats: params.get("stats")?.split(",").filter(Boolean) ?? [],
})

export function readArmoryScope(params: URLSearchParams): ArmoryScope {
  const scope = params.get("list")
  return scope === "patch" || scope === "editing" ? scope : "all"
}

export function armoryAccepts(kind: WarehouseKind, { tier, stats }: ArmoryFilter, locale: string) {
  return ({ entry }: { entry: ArmoryEntry }) => {
    if (!hasFilters(kind)) return true
    const content = entry.content as ItemContent | ArcanaContent
    if (tier && content.tier !== Number(tier)) return false
    if (!stats.length) return true
    if (kind === "arcana") return stats.every((key) => content.stats.some((stat) => stat.key === key))
    const reading = itemReaderContent(content as ItemContent, warehouseText(content.translations, locale))
    return itemMatchesStatFilters(itemFilterStats(reading), stats)
  }
}

/** The stats a catalog can be narrowed by, named as its entries name them. */
export function statOptions(kind: "items" | "arcana", entries: readonly ArmoryEntry[], locale: string) {
  if (kind === "items") return ITEM_STAT_FILTERS.map(({ key, vi }) => ({ key, label: vi }))
  const labels = new Map<string, string>()
  for (const { content } of entries)
    for (const { key } of (content as ArcanaContent).stats) {
      const label = warehouseText(content.translations, locale)?.statLabels?.[key]
      if (label || !labels.has(key)) labels.set(key, label || key)
    }
  return [...labels].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, locale))
}
