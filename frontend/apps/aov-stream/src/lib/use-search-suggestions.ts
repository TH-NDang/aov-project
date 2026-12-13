import { useEffect, useMemo, useState } from "react"
import { keepPreviousData, useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query"
import type { CommunityProfile, CompetitionParticipant, CompetitionView, FeedPost } from "@aov/community-contracts"
import { participantPath } from "./participant-model"
import { matchingCompetitions, matchRank, rankGroups, type MatchRank } from "./search-model"
import { PAGE_SCOPES, pageSearchQuery, participantSearchQuery, postSearchQuery } from "./search-queries"
import { shortCompetitionName } from "./season-name"
import { competitionCatalogQuery } from "./tournament-api"

type Base = { id: string; to: string; name: string; rank: MatchRank }
export type Suggestion =
  | (Base & { kind: "COMPETITION"; entry: CompetitionView })
  | (Base & { kind: CompetitionParticipant["kind"]; item: CompetitionParticipant })
  | (Base & { kind: "PAGE"; profile: CommunityProfile })
  | (Base & { kind: "POST"; feed: FeedPost })
export type SuggestionKey = "COMPETITION" | CompetitionParticipant["kind"] | "PAGE" | "POST"
export type SuggestionGroup = {
  key: SuggestionKey
  items: Suggestion[]
  ranks: MatchRank[]
  /** Everything the search finds of this kind, of which `items` are the closest. */
  total: number
}

/** Server searches start at two characters: one matches most names and tells the reader nothing yet. */
export const REMOTE_FROM = 2

/** The value once it has stopped changing for `delay` ms, so typing a word asks the server once, not per key. */
export function useSettled(value: string, delay: number) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return settled
}

/** The closest first, the server's order (latest seen first) between equals. */
export const byRank = <T extends Suggestion>(items: T[]) =>
  items
    .map((item, order) => ({ item, order }))
    .sort((a, b) => a.item.rank - b.item.rank || a.order - b.order)
    .map(({ item }) => item)

export const participantSuggestion = (item: CompetitionParticipant, term: string): Suggestion => ({
  kind: item.kind,
  id: item.id,
  to: participantPath(item),
  name: item.name,
  rank: matchRank([item.name, item.shortName], term),
  item,
})

export const competitionSuggestion = (entry: CompetitionView, term: string): Suggestion => ({
  kind: "COMPETITION",
  id: entry.id,
  to: `/competitions/${entry.id}`,
  name: entry.content.tournament.name,
  rank: matchRank([entry.content.tournament.name, shortCompetitionName(entry), entry.content.plan.circuit], term),
  entry,
})

export const pageSuggestion = (profile: CommunityProfile, term: string): Suggestion => {
  const name = profile.content?.name || profile.code
  return {
    kind: "PAGE",
    id: profile.id,
    to: `/pages/${profile.code}`,
    name,
    rank: matchRank([name, profile.content?.shortName], term),
    profile,
  }
}

export const postSuggestion = (feed: FeedPost): Suggestion => ({
  kind: "POST",
  id: feed.post.id,
  to: `/posts/${feed.post.id}`,
  name: feed.post.title || feed.post.body.split("\n")[0] || "",
  // Posts answer in their words, never in a name, so they never lead.
  rank: 2,
  feed,
})

/**
 * What the field finds for a search while `shown`, in groups: competitions (read from the catalog every list already
 * keeps), teams, players and staff, pages (organizations, circuits, creators), then posts. Each group holds `size` at
 * most and says how many there are in all; the groups come in the order of their closest name.
 */
export function useSearchSuggestions(search: string, size: number, shown: boolean) {
  const typed = search.trim()
  const term = useSettled(typed, 160)
  // Nothing is read until the suggestions show: most pages are opened without a search.
  const remote = shown && term.length >= REMOTE_FROM
  // While the next word is read, the suggestions of the last one stay, so the list does not blink at every key.
  const options = { enabled: remote, placeholderData: keepPreviousData }
  const participants = {
    TEAM: useInfiniteQuery({ ...participantSearchQuery("TEAM", term), ...options }),
    PLAYER: useInfiniteQuery({ ...participantSearchQuery("PLAYER", term), ...options }),
    PERSON: useInfiniteQuery({ ...participantSearchQuery("PERSON", term), ...options }),
  }
  const pages = useQueries({ queries: PAGE_SCOPES.map((scope) => ({ ...pageSearchQuery(scope, term), ...options })) })
  const posts = useInfiniteQuery({ ...postSearchQuery(term), ...options })
  const catalog = useQuery({ ...competitionCatalogQuery, enabled: shown && !!term })
  const competitions = useMemo(() => (term ? matchingCompetitions(catalog.data ?? [], term) : []), [catalog.data, term])

  const people = (kind: CompetitionParticipant["kind"]): SuggestionGroup => {
    const found = remote ? participants[kind].data?.pages[0] : undefined
    const items = byRank((found?.items || []).map((item) => participantSuggestion(item, term))).slice(0, size)
    return { key: kind, items, ranks: items.map((item) => item.rank), total: found?.totalElements ?? 0 }
  }
  const competitionItems = competitions.slice(0, size).map((entry) => competitionSuggestion(entry, term))
  const pageItems = byRank(
    pages.flatMap((group) => ((remote && group.data?.items) || []).map((profile) => pageSuggestion(profile, term))),
  ).slice(0, Math.max(2, size - 1))
  const pageTotal = remote ? pages.reduce((sum, group) => sum + (group.data?.totalElements ?? 0), 0) : 0
  const foundPosts = remote ? posts.data?.pages[0] : undefined
  const postItems = (foundPosts?.items || []).slice(0, Math.min(size, 3)).map(postSuggestion)
  const groups = [
    ...rankGroups<SuggestionGroup>([
      people("TEAM"),
      {
        key: "COMPETITION",
        items: competitionItems,
        ranks: competitionItems.map((item) => item.rank),
        total: competitions.length,
      },
      people("PLAYER"),
      people("PERSON"),
      { key: "PAGE", items: pageItems, ranks: pageItems.map((item) => item.rank), total: pageTotal },
    ]),
    // Posts close the list: their words answered, not a name.
    ...(postItems.length
      ? [
          {
            key: "POST" as const,
            items: postItems,
            ranks: postItems.map((item) => item.rank),
            total: foundPosts?.totalElements ?? 0,
          },
        ]
      : []),
  ]
  const asked = [...Object.values(participants), ...pages, posts]
  return {
    term,
    groups,
    /** Still typing, or still reading what was typed. */
    pending:
      typed !== term ||
      (!!term && catalog.isPending) ||
      (remote && asked.some((query) => query.isPending || query.isPlaceholderData)),
    failed: (catalog.isError && !catalog.data) || (remote && asked.some((query) => query.isLoadingError)),
    retry: () => {
      void catalog.refetch()
      asked.forEach((query) => void query.refetch())
    },
  }
}

/** Every suggestion in reading order, as the field's arrow keys move through them. */
export const suggestionList = (groups: SuggestionGroup[]) => groups.flatMap((group) => group.items)
