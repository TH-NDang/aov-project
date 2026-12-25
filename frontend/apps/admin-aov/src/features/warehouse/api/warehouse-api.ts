import { useQuery, type QueryClient } from "@tanstack/react-query"
import { invalidateReferenceCatalog } from "../../terminology/reference-api"
import { backendRequest } from "@/app/auth/session"
import type { Request } from "@/lib/api/publishing-api"
import type { PageSlice } from "@/lib/hero-types"
import type { WarehouseEntry, WarehouseMetadata, WarehouseRevision, SpellRemoval } from "../model/warehouse-types"
import type { WarehouseContents, WarehouseKind, EnchantmentContent } from "@aov/ui/lib/warehouse-content"

export const warehouseKeys = {
  all: ["warehouse"] as const,
  ruleset: (kind: WarehouseKind, rulesetId: string) => ["warehouse", kind, rulesetId] as const,
  catalog: (kind: WarehouseKind, rulesetId: string, locale: string) => ["warehouse", kind, rulesetId, locale] as const,
  metadata: (kind: "items" | "enchantments") => ["warehouse", "metadata", kind] as const,
  drafts: (kind: WarehouseKind, rulesetId: string, locale: string) =>
    ["warehouse", kind, rulesetId, locale, "drafts"] as const,
  inForce: (kind: WarehouseKind, rulesetId: string, locale: string, patchId: string) =>
    ["warehouse", kind, rulesetId, locale, "patch", patchId] as const,
  changes: (kind: string, rulesetId: string, locale: string) =>
    ["warehouse", "changes", kind, rulesetId, locale] as const,
  history: (kind: string, entryId: string) => ["warehouse", "history", kind, entryId] as const,
  revision: (kind: string, entryId: string, revisionId: string) =>
    ["warehouse", "revision", kind, entryId, revisionId] as const,
  removals: (id: string, rulesetId: string) => ["warehouse", "removals", id, rulesetId] as const,
  oldIcons: (itemId: string) => ["warehouse", "old-icons", itemId] as const,
}
export function invalidateWarehouseCatalogs(client: QueryClient) {
  return Promise.all([client.invalidateQueries({ queryKey: warehouseKeys.all }), invalidateReferenceCatalog(client)])
}
/**
 * Puts a version the server just returned in the place of itself, or of the one it was made from, until the catalog is
 * read again. A version of the patch in play leaves the one a later patch holds alone.
 */
export function storeWarehouseEntry(client: QueryClient, kind: WarehouseKind, entry: WarehouseEntry) {
  const { id, sourceRevisionId, rulesetId } = entry.revision
  const catalogKey = warehouseKeys.catalog(kind, rulesetId, "").length
  client.setQueriesData<WarehouseEntry[]>(
    {
      queryKey: warehouseKeys.ruleset(kind, rulesetId),
      predicate: ({ queryKey }) => queryKey.length === catalogKey,
    },
    (rows) => rows?.map((row) => ([id, sourceRevisionId].includes(row.revision.id) ? entry : row)),
  )
}
export interface WarehouseScope {
  draftsOnly?: boolean
  seasonId?: string
  patchVariantId?: string
  includeUnchanged?: boolean
  includeUnscoped?: boolean
}
export interface ItemOldIcons {
  assetIds: string[]
}
export function createWarehouseApi(request: Request = backendRequest) {
  const send = <T>(path: string, method: string, body: unknown) =>
    request<T>(path, { method, body: JSON.stringify(body) })
  return {
    async list<K extends WarehouseKind>(
      kind: K,
      rulesetId: string,
      locale: string,
      signal?: AbortSignal,
      scope?: WarehouseScope,
    ) {
      const rows: WarehouseEntry<WarehouseContents[K]>[] = []
      let page = 0
      while (true) {
        const params = new URLSearchParams({ rulesetId, locale, page: String(page), size: "100" })
        if (scope?.draftsOnly) params.set("draftsOnly", "true")
        if (scope?.includeUnchanged) params.set("includeUnchanged", "true")
        if (scope?.includeUnscoped) params.set("includeUnscoped", "true")
        if (scope?.seasonId) params.set("seasonId", scope.seasonId)
        if (scope?.patchVariantId) params.set("patchVariantId", scope.patchVariantId)
        const slice = await request<PageSlice<WarehouseEntry<WarehouseContents[K]>>>(`/admin/${kind}?${params}`, {
          signal,
        })
        rows.push(...slice.items)
        if (!slice.items.length || rows.length >= slice.totalElements) return rows
        page++
      }
    },
    read: <K extends WarehouseKind>(kind: K, id: string, revisionId: string) =>
      request<WarehouseEntry<WarehouseContents[K]>>(`/admin/${kind}/${id}/revisions/${revisionId}`),
    revisions: (kind: WarehouseKind, id: string) => request<WarehouseRevision[]>(`/admin/${kind}/${id}/revisions`),
    create: <K extends WarehouseKind>(
      kind: K,
      value: {
        code: string
        rulesetId: string
        initialLocale: string
        name: string
        content: WarehouseContents[K]
        effectiveFromPatchVariantId?: string | null
      },
    ) => send<WarehouseEntry<WarehouseContents[K]>>(`/admin/${kind}`, "POST", value),
    save: <K extends WarehouseKind>(
      kind: K,
      entry: WarehouseEntry<WarehouseContents[K]>,
      content: WarehouseContents[K],
      effectiveFromPatchVariantId?: string | null,
    ) =>
      send<WarehouseEntry<WarehouseContents[K]>>(`/admin/${kind}/${entry.id}/drafts/${entry.revision.id}`, "PUT", {
        expectedVersion: entry.revision.version,
        content,
        ...(effectiveFromPatchVariantId ? { effectiveFromPatchVariantId } : {}),
        ...((kind === "items" || kind === "spells") &&
        entry.revision.effectiveFromPatchVariantId &&
        effectiveFromPatchVariantId === null &&
        entry.revision.cause === "DATA_BASELINE" &&
        !entry.revision.sourceRevisionId
          ? { clearPatchContext: true }
          : {}),
        changeNote: "Update catalog content",
      }),
    fork: <K extends WarehouseKind>(
      kind: K,
      entry: WarehouseEntry<WarehouseContents[K]>,
      cause = "CONTENT_CORRECTION",
      patchVariantId?: string,
    ) =>
      send<WarehouseEntry<WarehouseContents[K]>>(`/admin/${kind}/${entry.id}/drafts`, "POST", {
        rulesetId: entry.revision.rulesetId,
        sourceRevisionId: entry.revision.id,
        cause,
        effectiveFromPatchVariantId: patchVariantId ?? null,
        changeNote: "Create working copy",
      }),
    publish: <K extends WarehouseKind>(kind: K, entry: WarehouseEntry<WarehouseContents[K]>) =>
      send<WarehouseEntry<WarehouseContents[K]>>(
        `/admin/${kind}/${entry.id}/drafts/${entry.revision.id}/publish`,
        "POST",
        { expectedVersion: entry.revision.version, changeNote: "Publish reviewed catalog content" },
      ),
    discard: <K extends WarehouseKind>(kind: K, entry: WarehouseEntry<WarehouseContents[K]>) =>
      send<WarehouseEntry<WarehouseContents[K]>>(
        `/admin/${kind}/${entry.id}/drafts/${entry.revision.id}/discard`,
        "POST",
        { expectedVersion: entry.revision.version, changeNote: "Discard working copy" },
      ),
    spellRemovals: (id: string, rulesetId: string) =>
      request<SpellRemoval[]>(`/admin/spells/${id}/removals?${new URLSearchParams({ rulesetId })}`),
    recordSpellRemoval: (
      id: string,
      value: { revisionId: string; patchVariantId: string; sourceUrl: string; notes: string | null },
    ) => send<SpellRemoval>(`/admin/spells/${id}/removals`, "POST", value),
    /** The pictures an item had before this one; adding or removing one shows on the Wiki at once (ADR-085). */
    oldIcons: (itemId: string, signal?: AbortSignal) =>
      request<ItemOldIcons>(`/admin/items/${itemId}/old-icons`, { signal }),
    addOldIcon: (itemId: string, assetId: string) =>
      request<ItemOldIcons>(`/admin/items/${itemId}/old-icons/${assetId}`, { method: "PUT" }),
    removeOldIcon: (itemId: string, assetId: string) =>
      request<ItemOldIcons>(`/admin/items/${itemId}/old-icons/${assetId}`, { method: "DELETE" }),
    metadata: (kind: "items" | "enchantments") =>
      request<WarehouseMetadata[]>(`/admin/${kind === "items" ? "item-categories" : "enchantment-branches"}`),
    reorderBranches: (entries: WarehouseMetadata[]) =>
      send<WarehouseMetadata[]>("/admin/enchantment-branches/order", "PUT", {
        entries: entries.map((entry) => ({ code: entry.code, expectedVersion: entry.version })),
      }),
    reorderEnchantments: (
      rulesetId: string,
      branchCode: string,
      tier: number,
      entries: WarehouseEntry<EnchantmentContent>[],
    ) =>
      send<WarehouseEntry<EnchantmentContent>[]>("/admin/enchantments/order", "PUT", {
        rulesetId,
        branchCode,
        tier,
        entries: entries.map((entry) => ({
          id: entry.id,
          revisionId: entry.revision.id,
          expectedVersion: entry.revision.version,
        })),
      }),
    saveMetadata: (kind: "items" | "enchantments", value: WarehouseMetadata) =>
      send<WarehouseMetadata>(
        `/admin/${kind === "items" ? "item-categories" : "enchantment-branches"}/${encodeURIComponent(value.code)}`,
        "PUT",
        {
          expectedVersion: value.version,
          displayOrder: value.displayOrder,
          iconAssetId: value.iconAssetId,
          backgroundAssetId: value.backgroundAssetId,
          color: value.color,
          translations: value.translations,
        },
      ),
  }
}
export const warehouseApi = createWarehouseApi()
/** Every entry at its newest version, which may be one of a patch that is not live yet: see `useCatalogVersions`. */
export function useWarehouseCatalog<K extends WarehouseKind>(kind: K, rulesetId: string, locale: string) {
  return useQuery({
    queryKey: warehouseKeys.catalog(kind, rulesetId, locale),
    queryFn: ({ signal }) => warehouseApi.list(kind, rulesetId, locale, signal),
    enabled: !!rulesetId,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  })
}
/** Every version of one entry, newest first: the version sheet and the history tab read the same list. */
export function useWarehouseRevisions(kind: WarehouseKind, entryId: string | undefined) {
  return useQuery({
    queryKey: warehouseKeys.history(kind, entryId ?? ""),
    queryFn: () => warehouseApi.revisions(kind, entryId!),
    enabled: !!entryId,
  })
}
export function useWarehouseMetadata(kind: "items" | "enchantments") {
  return useQuery({
    queryKey: warehouseKeys.metadata(kind),
    queryFn: () => warehouseApi.metadata(kind),
    staleTime: 60000,
  })
}
