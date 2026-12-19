import { useEffect, useMemo, useState } from "react"
import { keepPreviousData, useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query"
import type { CommunityProfile, CompetitionParticipant, CompetitionView, FeedPost } from "@aov/community-contracts"
import { useStreamLocale } from "../components/stream-locale"
import { competitionMatchHref, type CompetitionMatch } from "./match-model"
import { matchesBetween, versusSearch } from "./match-search"
import { participantPath } from "./participant-model"
import { wikiCatalogQuery } from "./reference-api"
import {
  competitionRank,
  distinctSuggestions,
  FOUND_ELSEWHERE,
  matchingCompetitions,
  matchRank,
  NO_MATCH,
  rankGroups,
  type MatchRank,
} from "./search-model"
import { PAGE_SCOPES, pageSearchQuery, participantSearchQuery, postSearchQuery } from "./search-queries"
import { searchShortcuts, type SearchShortcutTarget } from "./search-shortcuts"
import { namesCompetitionSeries } from "./search-vocabulary"
import { competitionCatalogQuery } from "./tournament-api"

/**
 * `twin`: another suggestion of its group bears the same name, so the row says what sets it apart. `wiki`: the
 * suggestion opens on the Wiki, at this address without its language, rather than at `to` on Stream.
 */
type Base = { id: string; to: string; name: string; rank: MatchRank; twin?: boolean; wiki?: string }
export type Suggestion =
  | (Base & { kind: "COMPETITION"; entry: CompetitionView })
  | (Base & { kind: CompetitionParticipant["kind"]; item: CompetitionParticipant })
  | (Base & { kind: "PAGE"; profile: CommunityProfile })
  | (Base & { kind: "POST"; feed: FeedPost })
  | (Base & { kind: "MATCH"; match: CompetitionMatch })
  | (Base & { kind: "SHORTCUT"; shortcut: SearchShortcutTarget })
/** The kinds the panel can show in full, each on a tab of its own. */
export type TabKey = "COMPETITION" | CompetitionParticipant["kind"] | "PAGE" | "POST"
export type SuggestionKey = TabKey | "MATCH" | "SHORTCUT"
export type SuggestionGroup = {
  key: SuggestionKey
  items: Suggestion[]
  ranks: MatchRank[]
  /** Everything the search finds of this kind, of which `items` are the closest. */
  total: number
}

/** Whether a group is a kind the panel has a tab for; matches and shortcuts are offered only among the others. */
export const tabbed = (key: SuggestionKey): key is TabKey => key !== "MATCH" && key !== "SHORTCUT"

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

/** What the server found though none of the names here answers it, such as by an alias or a close spelling. */
const served = (rank: MatchRank) => (rank === NO_MATCH ? FOUND_ELSEWHERE : rank)

export const participantSuggestion = (item: CompetitionParticipant, term: string): Suggestion => ({
  kind: item.kind,
  id: item.id,
  to: participantPath(item),
  name: item.name,
  rank: served(matchRank([item.name, item.shortName], term)),
  item,
})

export const competitionSuggestion = (entry: CompetitionView, term: string): Suggestion => ({
  kind: "COMPETITION",
  id: entry.id,
  to: `/competitions/${entry.id}`,
  name: entry.content.tournament.name,
  rank: competitionRank(entry, term),
  entry,
})

export const pageSuggestion = (profile: CommunityProfile, term: string): Suggestion => {
  const name = profile.content?.name || profile.code
  return {
    kind: "PAGE",
    id: profile.id,
    to: `/pages/${profile.code}`,
    name,
    rank: served(matchRank([name, profile.content?.shortName, profile.code], term)),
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

/** A match by its teams' short names, with the score between them once there is one: "SGP 3–1 FL". */
export const matchSuggestion = ({ entry, rank }: { entry: CompetitionMatch; rank: MatchRank }): Suggestion => {
  const { teams } = entry.competition.content
  const side = (id: string | null | undefined) => (id ? teams[id]?.shortName || teams[id]?.name : null) || "?"
  const { scoreA, scoreB } = entry.result || {}
  const score = scoreA != null && scoreB != null ? `${scoreA}–${scoreB}` : "–"
  return {
    kind: "MATCH",
    id: `${entry.competition.id}:${entry.match.key}`,
    to: competitionMatchHref(entry.competition.id, entry.match.key),
    name: `${side(entry.result?.teamAId || entry.match.a.teamId)} ${score} ${side(entry.result?.teamBId || entry.match.b.teamId)}`,
    rank,
    match: entry,
  }
}

export const shortcutSuggestion = (shortcut: SearchShortcutTarget): Suggestion => ({
  kind: "SHORTCUT",
  id: shortcut.kind,
  to: "to" in shortcut ? shortcut.to : "",
  wiki: "wiki" in shortcut ? shortcut.wiki : undefined,
  name: shortcut.kind === "HERO" ? shortcut.name : "",
  rank: 0,
  shortcut,
})

/**
 * What the field finds for a search while `shown`, in groups: first where the search asks for a page of Stream or
 * names a hero or the game, a row to it; the matches between two teams for "sgp vs fl"; then competitions (read from
 * the catalog every list already keeps), teams, players and staff, pages (organizations, circuits, creators), then
 * posts. Each group holds `size` at most and says how many there are in all; the groups come in the order of their
 * closest name, the competitions first for a series' short name.
 */
export function useSearchSuggestions(search: string, size: number, shown: boolean) {
  const { languageTag } = useStreamLocale()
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
  // The heroes' names come with the Wiki's catalog, which the texts of Stream read anyway; a hero is named in three
  // letters.
  const wiki = useQuery({ ...wikiCatalogQuery(languageTag), enabled: shown && term.length >= 3 })
  const competitions = useMemo(() => (term ? matchingCompetitions(catalog.data ?? [], term) : []), [catalog.data, term])
  const versus = useMemo(() => versusSearch(term), [term])
  const matches = useMemo(
    () => (versus && catalog.data ? matchesBetween(catalog.data, versus) : []),
    [catalog.data, versus],
  )
  const shortcuts = useMemo(
    () => (term ? searchShortcuts(term, wiki.data ?? [], languageTag) : []),
    [term, wiki.data, languageTag],
  )

  const people = (kind: CompetitionParticipant["kind"]): SuggestionGroup => {
    const found = remote ? participants[kind].data?.pages[0] : undefined
    const items = distinctSuggestions(
      byRank((found?.items || []).map((item) => participantSuggestion(item, term))),
    ).slice(0, size)
    return { key: kind, items, ranks: items.map((item) => item.rank), total: found?.totalElements ?? 0 }
  }
  const competitionItems = distinctSuggestions(
    competitions.slice(0, size).map((entry) => competitionSuggestion(entry, term)),
  )
  const pageItems = distinctSuggestions(
    byRank(
      pages.flatMap((group) => ((remote && group.data?.items) || []).map((profile) => pageSuggestion(profile, term))),
    ),
  ).slice(0, Math.max(2, size - 1))
  const pageTotal = remote ? pages.reduce((sum, group) => sum + (group.data?.totalElements ?? 0), 0) : 0
  const foundPosts = remote ? posts.data?.pages[0] : undefined
  const postItems = (foundPosts?.items || []).slice(0, Math.min(size, 3)).map(postSuggestion)
  const matchItems = matches.slice(0, size + 1).map(matchSuggestion)
  const shortcutItems = shortcuts.map(shortcutSuggestion)
  const groups = [
    // Where the words ask for a page, that page comes before anything they name.
    ...(shortcutItems.length
      ? [{ key: "SHORTCUT" as const, items: shortcutItems, ranks: shortcutItems.map(() => 0 as const), total: 0 }]
      : []),
    ...rankGroups<SuggestionGroup>(
      [
        { key: "MATCH", items: matchItems, ranks: matchItems.map((item) => item.rank), total: matchItems.length },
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
      ],
      matchItems.length ? "MATCH" : namesCompetitionSeries(term) ? "COMPETITION" : undefined,
    ),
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
