import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import type { LibraryCategory, LibraryChannelKind, LibraryOverview, LibraryVideo } from "@aov/ui/lib/video-library"
import { communityGet, type WikiPage } from "./wiki-api"

/** What the reader narrowed the library to; an absent field keeps every video. */
export interface LibraryFilter {
  form?: "VIDEO" | "SHORT"
  category?: LibraryCategory
  heroId?: string
  /** With a form as the hero, the hero holding it: its videos name the hero without the form (ADR-024). */
  holderId?: string
  /** Creators' tips instead of the official channels, which the library lists when this is left out (ADR-057). */
  kind?: LibraryChannelKind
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
    [
      ...libraryKeys.all,
      "list",
      filter.form ?? "",
      filter.category ?? "",
      filter.heroId ?? "",
      filter.holderId ?? "",
      filter.kind ?? "",
    ] as const,
  hero: (heroId: string, holderId?: string) => [...libraryKeys.all, "hero", heroId, holderId ?? ""] as const,
  one: (youtubeId: string) => [...libraryKeys.all, "one", youtubeId] as const,
  battlePasses: () => [...libraryKeys.all, "battle-passes"] as const,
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
  if (filter.heroId && filter.holderId) query.set("holderId", filter.holderId)
  if (filter.kind) query.set("kind", filter.kind)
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

/** How many of the creators' tips on one hero its page reads, long videos and Shorts together. */
export const HERO_TIPS = 24

/**
 * What the hero's page shows of the library for one hero: the newest Shorts and videos, and apart from them the
 * channel's videos about the hero itself (spotlights, new hero videos) and its guides, which the newest ones can bury;
 * and the creators' tips on the hero (ADR-057).
 */
export const libraryHeroQuery = (heroId: string, holderId?: string) =>
  queryOptions({
    queryKey: libraryKeys.hero(heroId, holderId),
    queryFn: async ({ signal }) => {
      const [shorts, videos, spotlights, guides, tips] = await Promise.all([
        communityGet<LibraryPage>(listPath({ form: "SHORT", heroId, holderId }, 0, 12), signal),
        communityGet<LibraryPage>(listPath({ form: "VIDEO", heroId, holderId }, 0, 8), signal),
        communityGet<LibraryPage>(listPath({ form: "VIDEO", category: "HERO", heroId, holderId }, 0, 4), signal),
        communityGet<LibraryPage>(listPath({ form: "VIDEO", category: "GUIDE", heroId, holderId }, 0, 8), signal),
        communityGet<LibraryPage>(listPath({ kind: "CREATOR", heroId, holderId }, 0, HERO_TIPS), signal),
      ])
      return { shorts, videos, spotlights, guides, tips }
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

/** The words the official channels write a battle pass with in titles: in full, and as its short form. */
// vi-only: words matched in Vietnamese video titles
const BATTLE_PASS_WORDS = ["sổ sứ mệnh", "ssm"]

/** The most the library gives per page. */
const SEARCH_PAGE_SIZE = 48

/**
 * Every published video and Short whose title names the battle pass, for the battle pass page to sort by pass. The
 * channels post a few a month, so the whole list is a few pages.
 */
export const battlePassVideosQuery = () =>
  queryOptions({
    queryKey: libraryKeys.battlePasses(),
    queryFn: async ({ signal }) => {
      const videos: LibraryVideo[] = []
      for (const words of BATTLE_PASS_WORDS) {
        for (let page = 0; ; page++) {
          const query = new URLSearchParams({ q: words, page: String(page), size: String(SEARCH_PAGE_SIZE) })
          const slice = await communityGet<LibraryPage>(`/videos?${query}`, signal)
          videos.push(...slice.items)
          if (nextPageOf(slice) === undefined) break
        }
      }
      return videos
    },
    staleTime: 120_000,
    retry: 1,
  })
