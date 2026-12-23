import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { currentCatalogScope } from "@/lib/catalog-scope"
import { useContentLocale, usePublicationOverview } from "../../publishing/api/publication-overview"
import { useImageContext } from "../../media/components/characters/character-image-context"
import { useCatalogChanges } from "../components/history/catalog-changes"
import { armoryAccepts, readArmoryFilter, readArmoryScope } from "../model/armory-filter"
import { armoryRows, filterArmory, groupArmory, inScope, type ArmoryRow } from "../model/armory-list"
import type { WarehouseMetadata } from "../model/warehouse-types"
import type { ArmoryEdits } from "./use-armory-edits"
import { useWarehouseCatalog, warehouseApi, warehouseKeys } from "./warehouse-api"

const NO_METADATA: WarehouseMetadata[] = []

/** One catalog of the armory with the edits made here, narrowed and grouped as the address asks. */
export function useArmory<K extends WarehouseKind>(kind: K, { edits }: Pick<ArmoryEdits<K>, "edits">) {
  const [params] = useSearchParams()
  const context = useImageContext()
  const locale = useContentLocale()
  const overview = usePublicationOverview()
  const catalog = useWarehouseCatalog(kind, context.rulesetId, locale)
  const changes = useCatalogChanges(kind, context.rulesetId, locale)
  // Only the shop groups and the enchantment branches have names and pictures of their own.
  const grouped = kind === "items" || kind === "enchantments"
  const metadata = useQuery({
    queryKey: warehouseKeys.metadata(kind === "items" ? "items" : "enchantments"),
    queryFn: () => warehouseApi.metadata(kind === "items" ? "items" : "enchantments"),
    enabled: grouped,
    staleTime: 60000,
  })
  const variants = overview.data?.variants
  const patchId = overview.data ? currentCatalogScope(overview.data).variantId : ""
  const rows = useMemo<ArmoryRow<K>[]>(
    () =>
      armoryRows({
        kind,
        entries: catalog.data ?? [],
        changes: changes.data ?? [],
        patchId,
        ordinals: new Map(variants?.map((variant) => [variant.id, variant.rulesetOrdinal])),
        edits,
        locale,
      }),
    [kind, catalog.data, changes.data, patchId, variants, edits, locale],
  )
  const groups = metadata.data ?? NO_METADATA
  const scope = readArmoryScope(params)
  const shown = filterArmory(rows, scope, context.q, armoryAccepts(kind, readArmoryFilter(params), locale))
  const reads = [context.rulesets, catalog, ...(grouped ? [metadata] : [])]
  const failed = reads.find((read) => read.isLoadingError)
  return {
    kind,
    context,
    locale,
    rulesetId: context.rulesetId,
    /** Every entry, with the edits made here already in it. */
    rows,
    metadata: groups,
    variants: variants ?? [],
    groups: groupArmory(kind, shown, groups, locale),
    scope,
    counts: {
      patch: rows.filter((row) => inScope(row, "patch")).length,
      editing: rows.filter((row) => inScope(row, "editing")).length,
    },
    pending: reads.some((read) => read.isPending),
    error: failed?.error,
    retry: () => void failed?.refetch(),
  }
}
export type Armory<K extends WarehouseKind = WarehouseKind> = ReturnType<typeof useArmory<K>>
