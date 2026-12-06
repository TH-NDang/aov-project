import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import type { LibraryCategory, LibraryOverview, LibraryVideo } from "@aov/ui/lib/video-library"
import { communityGet, type WikiPage } from "./wiki-api"

/** What the reader narrowed the library to; an absent field keeps every video. */
export interface LibraryFilter {
  form?: "VIDEO" | "SHORT"
  category?: LibraryCategory
  heroId?: string
}

export interface LibraryPage extends WikiPage<LibraryVideo> {
  page: number
  size: number
}

/** Every query key of the video library; reads and invalidation both use these. */
export const libraryKeys = {
  all: ["wiki", "library"] as const,
  overview: () => [...libraryKeys.all, "overview"] as const,
  list: (filter: LibraryFilter) =>
    [...libraryKeys.all, "list", filter.form ?? "", filter.category ?? "", filter.heroId ?? ""] as const,
  hero: (heroId: string) => [...libraryKeys.all, "hero", heroId] as const,
  one: (youtubeId: string) => [...libraryKeys.all, "one", youtubeId] as const,
}

const PAGE_SIZE = 24

/** The start of the library: its channels, the newest Shorts and the newest videos of each category. */
export const libraryOverviewQuery = () =>
  queryOptions({
    queryKey: libraryKeys.overview(),
    queryFn: ({ signal }) => communityGet<LibraryOverview>("/videos/overview", signal),
    staleTime: 120_000,
    retry: 1,
  })

function listPath(filter: LibraryFilter, page: number, size: number) {
  const query = new URLSearchParams({ page: String(page), size: String(size) })
  if (filter.form) query.set("form", filter.form)
  if (filter.category) query.set("category", filter.category)
  if (filter.heroId) query.set("heroId", filter.heroId)
  return `/videos?${query}`
}

/** One list of the library, read page by page as the reader scrolls. */
export const libraryListQuery = (filter: LibraryFilter) =>
  infiniteQueryOptions({
    queryKey: libraryKeys.list(filter),
    queryFn: ({ signal, pageParam }) => communityGet<LibraryPage>(listPath(filter, pageParam, PAGE_SIZE), signal),
    initialPageParam: 0,
    getNextPageParam: nextPageOf,
    staleTime: 120_000,
    retry: 1,
  })

/**
 * What the hero's page shows of the library for one hero: the newest Shorts and videos, and apart from them the
 * channel's videos about the hero itself (spotlights, new hero videos) and its guides, which the newest ones can bury.
 */
export const libraryHeroQuery = (heroId: string) =>
  queryOptions({
    queryKey: libraryKeys.hero(heroId),
    queryFn: async ({ signal }) => {
      const [shorts, videos, spotlights, guides] = await Promise.all([
        communityGet<LibraryPage>(listPath({ form: "SHORT", heroId }, 0, 12), signal),
        communityGet<LibraryPage>(listPath({ form: "VIDEO", heroId }, 0, 8), signal),
        communityGet<LibraryPage>(listPath({ form: "VIDEO", category: "HERO", heroId }, 0, 4), signal),
        communityGet<LibraryPage>(listPath({ form: "VIDEO", category: "GUIDE", heroId }, 0, 8), signal),
      ])
      return { shorts, videos, spotlights, guides }
    },
    staleTime: 120_000,
    retry: 1,
    enabled: !!heroId,
  })

/** One video by its YouTube id, for a link to a video that the loaded part of a list does not hold. */
export const libraryVideoQuery = (youtubeId: string | null) =>
  queryOptions({
    queryKey: libraryKeys.one(youtubeId ?? ""),
    queryFn: ({ signal }) => communityGet<LibraryVideo>(`/videos/${encodeURIComponent(youtubeId!)}`, signal),
    enabled: !!youtubeId,
    staleTime: 120_000,
    retry: false,
  })
