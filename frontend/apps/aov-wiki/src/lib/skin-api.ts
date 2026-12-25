import { queryOptions } from "@tanstack/react-query"
import type { HeroMedia } from "./hero-api"
import type { Release } from "./skin-release"
import { wikiCatalogParameters, wikiScopeKey, type WikiCatalogScope } from "./wiki-catalog"
import { wikiGet, wikiGetPages } from "./wiki-api"

/** Every query key of skins; reads and invalidation both use these. */
export const skinKeys = {
  collection: (scope: WikiCatalogScope) => ["wiki", "skin-collection", ...wikiScopeKey(scope)] as const,
  sample: (scope: WikiCatalogScope) => ["wiki", "skin-sample", ...wikiScopeKey(scope)] as const,
  hero: (heroCode: string, scope: WikiCatalogScope) =>
    ["wiki", "hero-skins", heroCode, ...wikiScopeKey(scope)] as const,
}

export interface SkinBadge {
  code: string
  name: string
  actualLocale: string
  icon?: HeroMedia
  /** The group the label is filed under: a rank ladder or a theme such as rank rewards. */
  group?: string | null
}

/** How the shop gives a skin today, in the market being read; `NOT_RELEASED` is a skin that market never got. */
export type SkinAcquisitionMethod = "VOUCHER" | "EVENT" | "NOT_OPEN" | "NOT_RELEASED" | "OTHER"

/**
 * The markets known to have a skin and those known to have never got it (ADR-072). A market in neither list is one
 * nobody has checked, which is not the same as not having it.
 */
export interface SkinMarkets {
  released: readonly string[]
  notReleased: readonly string[]
}

/** A group of skin labels; the Wiki filters by the themes and reads ranks from the label codes. */
export interface SkinGroup {
  code: string
  kind: "RANK" | "THEME"
  name: string
}

export interface SkinEntry {
  unscopedBaseline?: boolean
  heroId: string
  heroCode: string
  heroName: string
  heroHead?: HeroMedia
  skinKey: string
  name: string
  /** The game's name the Wiki translated `name` from; absent for a name the game gives itself. */
  translatedFrom?: string | null
  actualLocale: string
  rarityCode?: string
  badge?: SkinBadge
  portrait?: HeroMedia
  head?: HeroMedia
  art?: HeroMedia
  acquisition?: { method: SkinAcquisitionMethod; voucherPrice?: number | null } | null
  /** When the skin came out in the market being read; absent until recorded (ADR-053). */
  release?: Release | null
  /** Where the skin came out; absent while no market is recorded. */
  markets?: SkinMarkets | null
}

export interface SkinFilterOption {
  code: string
  name: string
}

export interface SkinCatalog {
  page: { items: SkinEntry[]; page: number; size: number; totalElements: number }
  heroes: SkinFilterOption[]
  rarities: SkinFilterOption[]
  groups?: SkinGroup[]
}

const SKIN_PAGE_SIZE = 60

const readSkinPages = (query: URLSearchParams, signal: AbortSignal) =>
  wikiGetPages<SkinCatalog, SkinEntry>("/skins", query, signal, {
    size: SKIN_PAGE_SIZE,
    items: (page) => page.page.items,
    total: (page) => page.page.totalElements,
    parallel: 3,
  })

export function skinCatalogQuery(scope: WikiCatalogScope) {
  return queryOptions({
    queryKey: skinKeys.collection(scope),
    queryFn: async ({ signal }) => {
      const query = wikiCatalogParameters(scope)
      const { first, items } = await readSkinPages(query, signal)
      const heads = new Map<string, string>()
      for (const skin of items) {
        const head = skin.heroHead?.currentVersion?.url
        if (head) heads.set(skin.heroCode, head)
      }
      return {
        items,
        heroes: first.heroes.map((option) => ({ ...option, image: heads.get(option.code) })),
        groups: first.groups ?? [],
      }
    },
    // The largest catalog of the wiki; IndexedDB keeps it whole for the next visit.
    meta: { storedAnswer: "wiki-skins@5" },
    staleTime: 60_000,
    retry: 1,
  })
}

/** One hero's skins, for showing them on the hero page without loading the whole collection, and the label groups. */
export function heroSkinsQuery(scope: WikiCatalogScope, heroCode: string) {
  return queryOptions({
    queryKey: skinKeys.hero(heroCode, scope),
    queryFn: async ({ signal }) => {
      const query = wikiCatalogParameters(scope)
      query.set("hero", heroCode)
      const { first, items } = await readSkinPages(query, signal)
      return { items, groups: first.groups ?? [] }
    },
    staleTime: 60_000,
    retry: 1,
  })
}

/** One small page of skins, for their artwork on the home page and in the sidebar without loading the whole collection. */
export const skinSampleQuery = (scope: WikiCatalogScope) =>
  queryOptions({
    queryKey: skinKeys.sample(scope),
    queryFn: async ({ signal }) => {
      const query = wikiCatalogParameters(scope, false)
      query.set("page", "0")
      query.set("size", "40")
      return (await wikiGet<SkinCatalog>(`/skins?${query}`, signal)).page.items
    },
    staleTime: 5 * 60_000,
    retry: 0,
  })
