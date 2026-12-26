import { useQuery } from "@tanstack/react-query"
import { warehouseName, type WarehouseContents, type WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { backendRequest } from "@/app/auth/session"
import type { WarehouseEntry } from "@/features/warehouse/model/warehouse-types"
import type { HeroRow, PageSlice } from "@/lib/hero-types"
import { WAREHOUSE_DOMAINS } from "./use-patch-counts"

/** An entry the Wiki reads from a patch that is not out. */
export interface LeakedEntry {
  id: string
  kind: WarehouseKind | "heroes"
  name: string
}

export interface OfficialReading {
  /** How many entries were read. */
  checked: number
  leaked: LeakedEntry[]
}

const officialReadingKeys = {
  of: (variantId: string, locale: string) => ["official-reading", variantId, locale] as const,
}

const SIZE = 100

async function everyPage<T>(read: (page: number) => Promise<PageSlice<T>>) {
  const rows: T[] = []
  for (let page = 0; ; page++) {
    const slice = await read(page)
    rows.push(...slice.items)
    if (!slice.items.length || rows.length >= slice.totalElements) return rows
  }
}

interface ListedHero {
  id: string
  name: string
  revisionId: string
  forms?: ListedHero[] | null
}

/** Asks for the lists a visitor of the Wiki gets, with no patch named, and looks for what comes from this one. */
async function readOfficial(variantId: string, locale: string, signal: AbortSignal): Promise<OfficialReading> {
  const query = (page: number) => new URLSearchParams({ locale, page: String(page), size: String(SIZE) })
  const catalogs = WAREHOUSE_DOMAINS.map(async (kind) => {
    const entries = await everyPage((page) =>
      backendRequest<PageSlice<WarehouseEntry<WarehouseContents[WarehouseKind]>>>(`/${kind}?${query(page)}`, {
        signal,
      }),
    )
    const leaked = entries.filter(({ revision }) => revision.effectiveFromPatchVariantId === variantId)
    return {
      checked: entries.length,
      leaked: leaked.map((entry) => ({ id: entry.id, kind, name: warehouseName(entry, locale) })),
    }
  })
  // The list of the Wiki names the version of a hero, not the patch it is from; the Admin list knows that.
  const heroes = Promise.all([
    everyPage((page) =>
      backendRequest<{ page: PageSlice<ListedHero> }>(`/heroes?${query(page)}`, { signal }).then((list) => list.page),
    ),
    everyPage((page) => backendRequest<PageSlice<HeroRow>>(`/admin/heroes?page=${page}&size=${SIZE}`, { signal })),
  ]).then(([listed, stored]) => {
    const own = new Set(
      stored.flatMap(({ revisions }) =>
        revisions.filter((revision) => revision.effectiveFromPatchVariantId === variantId).map(({ id }) => id),
      ),
    )
    const shown = listed.flatMap((hero) => [hero, ...(hero.forms ?? [])])
    return {
      checked: shown.length,
      leaked: shown
        .filter(({ revisionId }) => own.has(revisionId))
        .map(({ id, name }) => ({ id, kind: "heroes" as const, name })),
    }
  })
  const parts = await Promise.all([heroes, ...catalogs])
  return {
    checked: parts.reduce((sum, part) => sum + part.checked, 0),
    leaked: parts.flatMap((part): LeakedEntry[] => part.leaked),
  }
}

/** Whether anything recorded for a patch on the test server is served as the official version; read anew each time. */
export const useOfficialReading = (variantId: string, locale: string) =>
  useQuery({
    queryKey: officialReadingKeys.of(variantId, locale),
    queryFn: ({ signal }) => readOfficial(variantId, locale, signal),
    staleTime: 0,
    gcTime: 0,
  })
