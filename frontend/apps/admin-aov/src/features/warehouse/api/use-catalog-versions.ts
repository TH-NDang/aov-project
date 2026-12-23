import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { WarehouseContents, WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { patchOrder } from "@/lib/patch-order"
import { usePublicationOverview } from "../../publishing/api/publication-overview"
import { isAhead, splitVersions } from "../model/catalog-versions"
import type { WarehouseEntry } from "../model/warehouse-types"
import { useWarehouseCatalog, warehouseApi, warehouseKeys } from "./warehouse-api"

/** Kept between visits like the catalog itself; an edit made here reads it again. */
const KEPT = { staleTime: 60_000, refetchOnWindowFocus: false }

/** A catalog with, for each entry, the version players have now and the one a later patch already holds. */
export function useCatalogVersions<K extends WarehouseKind>(kind: K, rulesetId: string, locale: string) {
  const overview = usePublicationOverview()
  const newest = useWarehouseCatalog(kind, rulesetId, locale)
  const order = useMemo(() => overview.data && patchOrder(overview.data, rulesetId), [overview.data, rulesetId])
  // Most of the time no later patch touches the catalog, and what the server lists is what players have.
  const mixed = !!order && !!newest.data?.some((entry) => isAhead(entry, order))
  const inForce = useQuery({
    queryKey: warehouseKeys.inForce(kind, rulesetId, locale, order?.current ?? ""),
    queryFn: ({ signal }) =>
      warehouseApi.list(kind, rulesetId, locale, signal, {
        patchVariantId: order!.current,
        includeUnchanged: true,
        // Items and spells may be published before anyone knows which patch they are from.
        includeUnscoped: kind === "items" || kind === "spells",
      }),
    enabled: mixed,
    ...KEPT,
  })
  const drafts = useQuery({
    queryKey: warehouseKeys.drafts(kind, rulesetId, locale),
    queryFn: ({ signal }) => warehouseApi.list(kind, rulesetId, locale, signal, { draftsOnly: true }),
    enabled: mixed,
    ...KEPT,
  })
  const data = useMemo(() => {
    if (!order || !newest.data || (mixed && !(inForce.data && drafts.data))) return undefined
    return splitVersions<K>(newest.data, { inForce: inForce.data ?? [], drafts: drafts.data ?? [], order })
  }, [order, newest.data, mixed, inForce.data, drafts.data])
  const reads = [overview, newest, ...(mixed ? [inForce, drafts] : [])]
  const failed = reads.find((read) => read.isLoadingError)
  return {
    data,
    order,
    isPending: !data && !failed,
    isLoadingError: !!failed,
    error: failed?.error ?? null,
    refetch: () => failed?.refetch(),
  }
}

/** A catalog as players have it now, for whatever has to fit the game in play, such as a recommended build. */
export function useLiveCatalog<K extends WarehouseKind>(kind: K, rulesetId: string, locale: string) {
  const versions = useCatalogVersions(kind, rulesetId, locale)
  const data = useMemo<WarehouseEntry<WarehouseContents[K]>[] | undefined>(
    () => versions.data?.flatMap(({ live }) => live ?? []),
    [versions.data],
  )
  return { ...versions, data }
}
