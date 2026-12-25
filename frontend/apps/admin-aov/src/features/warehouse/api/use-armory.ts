import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { comingPatch } from "../../patch/coming-patch"
import { useContentLocale, usePublicationOverview } from "../../publishing/api/publication-overview"
import { useImageContext } from "../../media/components/characters/character-image-context"
import { useCatalogChanges } from "../components/history/catalog-changes"
import { armoryAccepts, readArmoryFilter, readArmoryScope } from "../model/armory-filter"
import { armoryRows, filterArmory, groupArmory, isOnlyComing, rowsIn, type ArmoryRows } from "../model/armory-list"
import type { WarehouseMetadata } from "../model/warehouse-types"
import type { ArmoryEdits } from "./use-armory-edits"
import { useCatalogVersions } from "./use-catalog-versions"
import { warehouseApi, warehouseKeys } from "./warehouse-api"

const NO_METADATA: WarehouseMetadata[] = []

/**
 * One catalog of the armory with the edits made here, narrowed and grouped as the address asks. It is read as players
 * have it now, unless the address names a later patch or an entry only such a patch brings.
 */
export function useArmory<K extends WarehouseKind>(kind: K, { edits }: Pick<ArmoryEdits<K>, "edits">) {
  const [params] = useSearchParams()
  const context = useImageContext()
  const locale = useContentLocale()
  const overview = usePublicationOverview()
  const catalog = useCatalogVersions(kind, context.rulesetId, locale)
  const changes = useCatalogChanges(kind, context.rulesetId, locale)
  // Only the shop groups and the enchantment branches have names and pictures of their own.
  const grouped = kind === "items" || kind === "enchantments"
  const metadata = useQuery({
    queryKey: warehouseKeys.metadata(kind === "items" ? "items" : "enchantments"),
    queryFn: () => warehouseApi.metadata(kind === "items" ? "items" : "enchantments"),
    enabled: grouped,
    staleTime: 60000,
  })
  const { data: entries, order } = catalog
  const versions = useMemo<ArmoryRows<K>>(
    () =>
      entries && order
        ? armoryRows({ kind, entries, changes: changes.data ?? [], order, edits, locale })
        : { live: [], coming: [] },
    [kind, entries, changes.data, order, edits, locale],
  )
  const scope = readArmoryScope(params)
  // A later patch is worth a tab once it holds something about this catalog, or when the address asks for it.
  const coming = useMemo(() => {
    if (!overview.data || !order) return undefined
    const held = new Set([
      ...(changes.data ?? []).map((change) => change.patchVariantId),
      ...versions.coming.map((row) => row.entry.revision.effectiveFromPatchVariantId),
    ])
    const holding = versions.coming.some((row) => row.coming) ? order.later.filter(({ id }) => held.has(id)) : []
    return comingPatch(holding.length || scope !== "coming" ? holding : order.later, overview.data)
  }, [overview.data, order, versions, changes.data, scope])

  const asked = params.get("item")
  const ahead =
    !!order?.isLater(params.get("patch")) ||
    versions.coming.some((row) => isOnlyComing(row) && (row.entry.id === asked || row.entry.code === asked))
  const groups = metadata.data ?? NO_METADATA
  const shown = filterArmory(rowsIn(versions, scope), context.q, armoryAccepts(kind, readArmoryFilter(params), locale))
  const reads = [context.rulesets, catalog, ...(grouped ? [metadata] : [])]
  const failed = reads.find((read) => read.isLoadingError)
  return {
    kind,
    context,
    locale,
    rulesetId: context.rulesetId,
    order,
    /** The later patch that already holds something about this catalog, such as the one on the test server. */
    coming,
    /** The entries are read as that patch leaves them. */
    ahead,
    /** Every entry of the version being read, with the edits made here already in it. */
    rows: ahead ? versions.coming : versions.live,
    metadata: groups,
    variants: overview.data?.variants ?? [],
    groups: groupArmory(kind, shown, { scope, metadata: groups, locale, comingNoun: coming?.noun }),
    scope,
    counts: {
      patch: rowsIn(versions, "patch").length,
      coming: rowsIn(versions, "coming").length,
      editing: rowsIn(versions, "editing").length,
    },
    pending: reads.some((read) => read.isPending),
    error: failed?.error,
    retry: () => void failed?.refetch(),
  }
}
export type Armory<K extends WarehouseKind = WarehouseKind> = ReturnType<typeof useArmory<K>>
