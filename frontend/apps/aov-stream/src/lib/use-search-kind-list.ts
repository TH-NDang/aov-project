import { useMemo } from "react"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import type { CompetitionParticipant } from "@aov/community-contracts"
import { byRecency } from "./competition-model"
import { matchingCompetitions } from "./search-model"
import { PAGE_SCOPES, pageListQuery, postSearchQuery, type PageScope } from "./search-queries"
import { competitionCatalogQuery, participantsQuery } from "./tournament-api"
import {
  byRank,
  competitionSuggestion,
  pageSuggestion,
  participantSuggestion,
  postSuggestion,
  REMOTE_FROM,
  type Suggestion,
  type SuggestionKey,
} from "./use-search-suggestions"

/** What the search panel shows: every kind together, or all of one kind. */
export type SearchTab = "all" | SuggestionKey

/** A part of a kind's list, with what loads more of it. */
export type KindSection = {
  key: string
  /** The name of the part, where a kind has several (pages: organizations, circuits, creators). */
  label?: readonly [string, string]
  items: Suggestion[]
  more?: { hasNextPage: boolean; isFetching: boolean; isError: boolean; fetchNextPage: () => Promise<unknown> }
  pending: boolean
}

const SCOPE_NAMES: Record<string, readonly [string, string]> = {
  ORGANIZATION: ["Tổ chức", "Organizations"],
  CIRCUIT: ["Hệ thống giải", "Tournament circuits"],
  CREATOR: ["Nhà sáng tạo", "Creators"],
}
const scopeName = (scope: PageScope) => SCOPE_NAMES[scope.personRole || scope.kind]!

const isPeople = (tab: SearchTab): tab is CompetitionParticipant["kind"] =>
  tab === "TEAM" || tab === "PLAYER" || tab === "PERSON"

/**
 * All of one kind the search finds, loading as the reader scrolls, or, before any word, all of that kind to browse.
 * Only the open kind is read.
 */
export function useSearchKindList(tab: SearchTab, term: string): KindSection[] {
  const people = useInfiniteQuery({
    ...participantsQuery(isPeople(tab) ? tab : "TEAM", term, 24),
    enabled: isPeople(tab),
  })
  const pages = tab === "PAGE"
  const organizations = useInfiniteQuery({ ...pageListQuery(PAGE_SCOPES[0]!, term), enabled: pages })
  const circuits = useInfiniteQuery({ ...pageListQuery(PAGE_SCOPES[1]!, term), enabled: pages })
  const creators = useInfiniteQuery({ ...pageListQuery(PAGE_SCOPES[2]!, term), enabled: pages })
  const posts = useInfiniteQuery({ ...postSearchQuery(term), enabled: tab === "POST" && term.length >= REMOTE_FROM })
  const catalog = useQuery({ ...competitionCatalogQuery, enabled: tab === "COMPETITION" })
  const competitions = useMemo(
    () => (term ? matchingCompetitions(catalog.data ?? [], term) : [...(catalog.data ?? [])].sort(byRecency)),
    [catalog.data, term],
  )
  const loader = (query: typeof people | typeof organizations | typeof posts) => ({
    hasNextPage: query.hasNextPage,
    isFetching: query.isFetchingNextPage,
    isError: query.isFetchNextPageError,
    fetchNextPage: query.fetchNextPage,
  })
  if (isPeople(tab))
    return [
      {
        key: tab,
        // Ranked page by page, so what is already shown never moves when the next page arrives.
        items: (people.data?.pages ?? []).flatMap((page) =>
          byRank(page.items.map((item) => participantSuggestion(item, term))),
        ),
        more: loader(people),
        pending: people.isPending,
      },
    ]
  if (pages)
    return [organizations, circuits, creators].map((query, index) => ({
      key: PAGE_SCOPES[index]!.personRole || PAGE_SCOPES[index]!.kind,
      label: scopeName(PAGE_SCOPES[index]!),
      items: (query.data?.pages ?? []).flatMap((page) =>
        byRank(page.items.map((profile) => pageSuggestion(profile, term))),
      ),
      more: loader(query),
      pending: query.isPending,
    }))
  if (tab === "COMPETITION")
    return [
      {
        key: tab,
        items: competitions.map((entry) => competitionSuggestion(entry, term)),
        pending: catalog.isPending,
      },
    ]
  if (tab === "POST")
    return [
      {
        key: tab,
        items: (posts.data?.pages.flatMap((page) => page.items) ?? []).map(postSuggestion),
        more: loader(posts),
        pending: posts.isPending,
      },
    ]
  return []
}

/** The kinds the search can browse without a word, in the order they are offered. */
export const BROWSE_KINDS = ["TEAM", "PLAYER", "PERSON", "PAGE", "COMPETITION"] as const

/**
 * How many of each kind there are, from the first page of the very lists a browsed kind opens, so a chip's count and
 * the list it opens are read once.
 */
export function useBrowseTotals(enabled: boolean): { key: SuggestionKey; total: number }[] {
  const teams = useInfiniteQuery({ ...participantsQuery("TEAM", "", 24), enabled })
  const players = useInfiniteQuery({ ...participantsQuery("PLAYER", "", 24), enabled })
  const staff = useInfiniteQuery({ ...participantsQuery("PERSON", "", 24), enabled })
  const organizations = useInfiniteQuery({ ...pageListQuery(PAGE_SCOPES[0]!, ""), enabled })
  const circuits = useInfiniteQuery({ ...pageListQuery(PAGE_SCOPES[1]!, ""), enabled })
  const creators = useInfiniteQuery({ ...pageListQuery(PAGE_SCOPES[2]!, ""), enabled })
  const catalog = useQuery({ ...competitionCatalogQuery, enabled })
  const first = (query: { data?: { pages: { totalElements: number }[] } }) => query.data?.pages[0]?.totalElements ?? 0
  const totals: Record<(typeof BROWSE_KINDS)[number], number> = {
    TEAM: first(teams),
    PLAYER: first(players),
    PERSON: first(staff),
    PAGE: first(organizations) + first(circuits) + first(creators),
    COMPETITION: catalog.data?.length ?? 0,
  }
  return BROWSE_KINDS.map((key) => ({ key, total: totals[key] })).filter((entry) => entry.total > 0)
}
