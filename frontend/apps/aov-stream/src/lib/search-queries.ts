import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"
import type { CompetitionParticipant, PersonRole, ProfileKind } from "@aov/community-contracts"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { communityApi } from "./community-api"
import { communityKeys } from "./community-keys"
import { participantsQuery } from "./tournament-api"

/**
 * Pages a search reads per kind, the same for the suggestions under the field and the full list of a kind, so a list
 * opens on answers the suggestions already read.
 */
export const SEARCH_GROUP_SIZE = 8

/**
 * The pages a search finds besides the teams and people of competitions: who organizes, the circuits, and the creators,
 * whose pages stand for no one in a competition.
 */
export type PageScope = { kind: ProfileKind; personRole?: PersonRole; channel?: true }
export const PAGE_SCOPES: readonly PageScope[] = [
  { kind: "ORGANIZATION" },
  { kind: "CIRCUIT" },
  { kind: "PERSON", personRole: "CREATOR" },
]
/** The players whose page links a YouTube channel; most have none, and their pages are long. */
export const PLAYER_CHANNELS: PageScope = { kind: "PLAYER", channel: true }
const scopeKey = ({ kind, personRole, channel }: PageScope) =>
  [kind, personRole, channel && "channel"].filter(Boolean).join(":")
const scopeQuery = ({ kind, personRole, channel }: PageScope) => ({
  kind,
  ...(personRole ? { personRole } : {}),
  ...(channel ? { channel: "true" } : {}),
})

/** Pages of one scope whose name holds the search. */
export const pageSearchQuery = (scope: PageScope, query: string) =>
  queryOptions({
    queryKey: communityKeys.pageSearch(scopeKey(scope), query),
    queryFn: () => communityApi.pages({ ...scopeQuery(scope), q: query, size: String(SEARCH_GROUP_SIZE) }),
    staleTime: 60_000,
  })

/** Every page of one scope whose name holds the search (all of them without one), loading as the reader scrolls. */
export const pageListQuery = (scope: PageScope, query: string, size = 24) =>
  infiniteQueryOptions({
    queryKey: communityKeys.pageSearchList(scopeKey(scope), `${query}|${size}`),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      communityApi.pages({
        ...scopeQuery(scope),
        ...(query ? { q: query } : {}),
        page: String(pageParam),
        size: String(size),
      }),
    getNextPageParam: nextPageOf,
    staleTime: 60_000,
  })

/** Teams, players or staff of published competitions whose name holds the search. */
export const participantSearchQuery = (kind: CompetitionParticipant["kind"], query: string) =>
  participantsQuery(kind, query, SEARCH_GROUP_SIZE)

/** Posts whose words hold the search, loading as the reader scrolls. */
export const postSearchQuery = (query: string) =>
  infiniteQueryOptions({
    queryKey: communityKeys.postSearch(query),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.posts({ q: query, page: String(pageParam), size: "10" }),
    getNextPageParam: nextPageOf,
    staleTime: 60_000,
  })
