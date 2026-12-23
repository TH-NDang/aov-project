import { useQuery } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { RELEASE_REGION } from "@/features/publishing/model/release-dates"
import type { CatalogHero, CatalogSkin } from "./release-dates-model"

const publishing = createPublishingApi(backendRequest)

type Media = { currentVersion?: { url?: string } | null } | null | undefined
type PageOf<T> = { page: { items: T[]; page: number; size: number; totalElements: number } }
type HeroItem = {
  id: string
  code: string
  name: string
  head?: Media
  forms?: { id: string; code: string; name: string; head?: Media }[]
}
type SkinItem = {
  heroId: string
  heroName: string
  skinKey: string
  name: string
  badge?: { name?: string | null } | null
  head?: Media
  portrait?: Media
}

const urlOf = (media: Media) => media?.currentVersion?.url || undefined

/** The largest pages the public lists serve. */
const HERO_PAGE = 100
const SKIN_PAGE = 60

export const releaseDateKeys = {
  catalog: (region: string) => ["release-dates", "catalog", region] as const,
}

/** Reads every page of a public list; an empty page ends it whatever the total says. */
async function readAll<T>(path: string, size: number, signal?: AbortSignal) {
  const items: T[] = []
  for (let page = 0; ; page++) {
    const { page: slice } = await backendRequest<PageOf<T>>(`${path}&page=${page}&size=${size}`, { signal })
    items.push(...slice.items)
    if (!slice.items.length || (page + 1) * slice.size >= slice.totalElements) return items
  }
}

/** Every published hero, with its forms, and every published skin of a market, as readers see them. */
async function loadCatalog(region: string, signal?: AbortSignal) {
  const query = `region=${region}&locale=vi-VN`
  const [heroes, skins] = await Promise.all([
    readAll<HeroItem>(`/heroes?${query}`, HERO_PAGE, signal),
    readAll<SkinItem>(`/skins?${query}`, SKIN_PAGE, signal),
  ])
  return {
    heroes: heroes.map((hero): CatalogHero => ({
      id: hero.id,
      code: hero.code,
      name: hero.name,
      head: urlOf(hero.head),
      forms: (hero.forms ?? []).map((form) => ({
        id: form.id,
        code: form.code,
        name: form.name,
        head: urlOf(form.head),
      })),
    })),
    skins: skins.map((skin): CatalogSkin => ({
      heroId: skin.heroId,
      heroName: skin.heroName,
      skinKey: skin.skinKey,
      name: skin.name,
      badge: skin.badge?.name ?? undefined,
      head: urlOf(skin.head) ?? urlOf(skin.portrait),
    })),
  }
}

export function useReleaseCatalog() {
  return useQuery({
    queryKey: releaseDateKeys.catalog(RELEASE_REGION),
    queryFn: ({ signal }) => loadCatalog(RELEASE_REGION, signal),
    staleTime: 300_000,
  })
}

/** Every recorded release of the market with its sources and review mark. */
export function useMarketReleases(enabled = true) {
  return useQuery({
    queryKey: publishingKeys.marketReleases(RELEASE_REGION),
    queryFn: ({ signal }) => publishing.marketReleases(RELEASE_REGION, signal),
    enabled,
    staleTime: 30_000,
  })
}
