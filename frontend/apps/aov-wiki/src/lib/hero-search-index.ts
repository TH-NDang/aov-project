import { queryOptions } from "@tanstack/react-query"
import type { FocalPoint } from "@aov/ui/lib/focal-point"
import type { SkinGroup } from "./skin-api"
import { wikiGet } from "./wiki-api"

/** Every query key of the search index; reads and invalidation both use these. */
export const searchIndexKeys = {
  heroes: (region: string, locale: string) => ["wiki", "hero-search-index", region, locale] as const,
}

/** One skin as the site search knows it: no texts, prices or picture sizes, which the search never shows. */
export interface SearchIndexSkin {
  key: string
  name: string
  /** The code of its badge, from which the Wiki reads its tier. */
  rarity?: string
  /** The group its badge is filed under. */
  group?: string
  /**
   * Its portrait, else its head or artwork; the sized copies come from the address (ADR-055). The large artwork is left
   * out: only the best answer shows it, read then with the hero's skins.
   */
  portrait?: { url: string; focalPoint?: FocalPoint }
}

export interface SearchIndexSkill {
  key: string
  /** 0 the passive, 1 to 3 the abilities; absent when the kit does not say. */
  slot?: number
  name: string
  icon?: string
}

export interface SearchIndexHero {
  id: string
  code: string
  name: string
  skins: SearchIndexSkin[]
  skills: SearchIndexSkill[]
}

/** Every skin of the library and every skill of the heroes readers see today, by hero (03, hero search index). */
export interface HeroSearchIndex {
  heroes: SearchIndexHero[]
  groups: SkinGroup[]
}

/**
 * What the search finds of heroes beyond the hero list, in one small read that replaces every page of the skin
 * catalog. It is read as the market is today, as the skins page reads it (ADR-053).
 */
export function heroSearchIndexQuery({ region, locale }: { region: string; locale: string }) {
  return queryOptions({
    queryKey: searchIndexKeys.heroes(region, locale),
    queryFn: ({ signal }) =>
      wikiGet<HeroSearchIndex>(`/hero-search-index?${new URLSearchParams({ region, locale })}`, signal),
    // Kept between visits, so the search opens with it at once.
    meta: { storedAnswer: "wiki-hero-search-index@1" },
    staleTime: 60_000,
    retry: 1,
  })
}
