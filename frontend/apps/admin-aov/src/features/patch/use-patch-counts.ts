import { useQueries, useQuery } from "@tanstack/react-query"
import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import type { Variant } from "@/features/publishing/api/publication-overview"
import { heroChangesOptions } from "@/features/publishing/api/hero-changes-api"
import { noteLines, useAdditionalNotes } from "@/features/publishing/components/setup/patch-additional-notes"
import { catalogChangesOptions, isGameplayChange } from "@/features/warehouse/components/history/catalog-changes"

export const WAREHOUSE_DOMAINS = [
  "items",
  "enchantments",
  "arcana",
  "spells",
] as const satisfies readonly WarehouseKind[]

export const PATCH_DOMAINS = [
  { key: "heroes", title: "Tướng" },
  { key: "items", title: "Trang bị" },
  { key: "enchantments", title: "Phù hiệu" },
  { key: "arcana", title: "Ngọc" },
  { key: "spells", title: "Phụ trợ" },
  { key: "general", title: "Khác" },
] as const
export type PatchDomain = (typeof PATCH_DOMAINS)[number]["key"]

/** How many heroes, items and notes a patch holds; a part still being read, or that failed, has no count. */
export function usePatchCounts({ id, rulesetId }: Variant, locale: string): Partial<Record<PatchDomain, number>> {
  const heroes = useQuery(heroChangesOptions(id, locale))
  const notes = useAdditionalNotes(id, locale)
  const warehouses = useQueries({
    queries: WAREHOUSE_DOMAINS.map((kind) => catalogChangesOptions(kind, rulesetId, locale)),
  })
  const owners = (index: number) => {
    const changes = warehouses[index]?.data?.filter(
      (change) => change.patchVariantId === id && isGameplayChange(change),
    )
    return changes && new Set(changes.map((change) => change.ownerId)).size
  }
  return {
    heroes: heroes.data?.length,
    ...Object.fromEntries(WAREHOUSE_DOMAINS.map((kind, index) => [kind, owners(index)])),
    general: notes.data && noteLines(notes.data.body).length,
  }
}
