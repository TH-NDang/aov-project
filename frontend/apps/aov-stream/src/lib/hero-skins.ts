import { queryOptions, skipToken } from "@tanstack/react-query"
import type { PageSlice } from "@aov/community-contracts"
import { wikiPublicRequest } from "./stream-api"

type Picture = { currentVersion?: { url: string } | null } | null

/** A skin of the Wiki's public list, as far as choosing one by its look needs. */
export type HeroSkin = { skinKey: string; name: string; portrait?: Picture; art?: Picture }

/** More than any hero has. */
const ALL = "60"

/** The skins of a hero by the hero's code, in the order the Wiki's list has them. */
export const heroSkinsQuery = (hero: string | null | undefined, locale: string) =>
  queryOptions({
    queryKey: ["hero-skins", hero, locale],
    queryFn: hero
      ? async ({ signal }) => {
          const query = new URLSearchParams({ hero, size: ALL, locale })
          return (await wikiPublicRequest<{ page: PageSlice<HeroSkin> }>(`/skins?${query}`, { signal })).page.items
        }
      : skipToken,
    staleTime: 5 * 60_000,
    retry: 1,
  })
