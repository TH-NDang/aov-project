import { queryOptions } from "@tanstack/react-query"
import type { HeroMedia } from "./hero-api"
import type { PublishedWarehouseRecord, WarehouseGroup, WarehouseKind } from "./warehouse-types"
import { wikiCatalogParameters, wikiScopeKey, type WikiCatalogScope } from "./wiki-catalog"
import { wikiGet, wikiGetAll } from "./wiki-api"

/** Every query key of the warehouse; reads and invalidation both use these. */
export const warehouseKeys = {
  catalog: (kind: WarehouseKind, scope: WikiCatalogScope) =>
    ["wiki", "warehouse", kind, ...wikiScopeKey(scope)] as const,
  groups: (kind: WarehouseKind, locale: string) => ["wiki", "warehouse-groups", kind, locale] as const,
  itemOldIcons: ["wiki", "item-old-icons"] as const,
}

async function readCatalogPages(kind: WarehouseKind, path: string, scope: WikiCatalogScope, signal: AbortSignal) {
  const rows = await wikiGetAll<Omit<PublishedWarehouseRecord, "kind">>(path, wikiCatalogParameters(scope), signal)
  // Each endpoint returns the content schema for its own catalog kind.
  return rows.map((entry) => ({ ...entry, kind }) as PublishedWarehouseRecord)
}

export function warehouseCatalogQuery(kind: WarehouseKind, scope: WikiCatalogScope) {
  return queryOptions({
    queryKey: warehouseKeys.catalog(kind, scope),
    queryFn: async ({ signal }) => {
      const current = await readCatalogPages(kind, `/${kind}`, scope, signal)
      if (kind !== "spells") return current

      const archived = await readCatalogPages(kind, "/spells/archived", scope, signal)
      const ids = new Set(current.map((entry) => entry.id))
      return [...current, ...archived.filter((entry) => !ids.has(entry.id))]
    },
    // Each catalog keeps its last answer in the browser, so a return visit shows it at once.
    meta: { storedAnswer: `wiki-warehouse-${kind}@1` },
    staleTime: 60_000,
    refetchOnWindowFocus: "always",
    retry: 1,
  })
}

type RemovedRow = { entry: Omit<PublishedWarehouseRecord, "kind">; removedInPatchCode: string | null }
type ArchivedRow = { entry: Omit<PublishedWarehouseRecord, "kind">; removalSummary: string | null }

/**
 * The entries a recorded change took out of the game, each as it was when removed (ADR-065), and after them the items
 * removed before the first patch on record (ADR-083). Only the catalog of today has them: one of a past patch already
 * holds what the game had then.
 */
export function warehouseRemovedQuery(kind: WarehouseKind, scope: WikiCatalogScope) {
  return queryOptions({
    queryKey: [...warehouseKeys.catalog(kind, scope), "removed"] as const,
    queryFn: async ({ signal }) => {
      const parameters = wikiCatalogParameters(scope, false)
      const [removed, archived] = await Promise.all([
        wikiGetAll<RemovedRow>(`/${kind}/removed`, parameters, signal),
        kind === "items" ? wikiGetAll<ArchivedRow>("/items/archived", parameters, signal) : [],
      ])
      return [
        ...removed.map(({ entry, removedInPatchCode }) => ({ entry, removedIn: { patchCode: removedInPatchCode } })),
        ...archived.map(({ entry, removalSummary }) => ({
          entry,
          removedIn: { patchCode: null, summary: removalSummary },
        })),
      ].map(({ entry, removedIn }) => ({ ...entry, kind, removedIn }) as PublishedWarehouseRecord)
    },
    enabled: !scope.seasonId && !scope.patchVariantId,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: "always",
    retry: 1,
  })
}

export function warehouseGroupsQuery(kind: WarehouseKind, locale: string) {
  return queryOptions({
    queryKey: warehouseKeys.groups(kind, locale),
    queryFn: ({ signal }) =>
      wikiGet<WarehouseGroup[]>(
        `/${kind === "items" ? "item-categories" : "enchantment-branches"}?${new URLSearchParams({ locale })}`,
        signal,
      ),
    enabled: kind === "items" || kind === "enchantments",
    meta: { storedAnswer: `wiki-warehouse-groups-${kind}@1` },
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: "always",
    retry: 1,
  })
}

/** The icons items had before the ones in play, for every item that has one, each oldest first (ADR-085). */
export function itemOldIconsQuery() {
  return queryOptions({
    queryKey: warehouseKeys.itemOldIcons,
    queryFn: ({ signal }) => wikiGet<{ items: { itemId: string; images: HeroMedia[] }[] }>("/items/old-icons", signal),
    staleTime: 300_000,
    retry: false,
  })
}
