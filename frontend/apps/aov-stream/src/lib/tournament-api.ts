import { infiniteQueryOptions, keepPreviousData, queryOptions } from "@tanstack/react-query"
import type {
  Catalog,
  CompetitionForecasts,
  CompetitionLineups,
  CompetitionScene,
  CompetitionStatistics,
  CompetitionView,
  CompetitionParticipant,
  FormerLogo,
  HeroBuilds,
  MatchForecastAnswer,
  PageSlice,
  PlayerAddress,
  PlayerStatistics,
  PublishedGame,
} from "@aov/community-contracts"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import {
  competitionPlayerNames,
  competitionsPlayerNames,
  competitionsProfileNames,
  gamePlayerNames,
  gamesPlayerNames,
  lineupsPlayerNames,
  participantsPlayerNames,
  scenePlayerNames,
} from "./player-names"
import { ApiError } from "./api-client"
import { itemShops } from "./usual-build"
import { communityGetAll, communityRequest } from "./stream-api"

/** Every query key of tournaments; reads and invalidation both use these. */
export const tournamentKeys = {
  cards: ["competition-cards"] as const,
  schedules: ["competition-schedules"] as const,
  scene: ["competition-scene"] as const,
  competition: (id: string) => ["competition", id] as const,
  teamCompetitions: (id: string) => ["team-competitions", id] as const,
  teamFormerLogos: (id: string) => ["team-former-logos", id] as const,
  playerCompetitions: (id: string) => ["player-competitions", id] as const,
  playerAddress: (id: string) => ["player-address", id] as const,
  personCompetitions: (id: string) => ["person-competitions", id] as const,
  circuitCompetitions: (id: string) => ["circuit-competitions", id] as const,
  eventFamily: (mainEventId: string) => ["event-family", mainEventId] as const,
  participants: (kind: string, q: string, size: number) => ["participants", kind, q, size] as const,
  seriesGames: (seriesId: string | null | undefined) => ["match-games", seriesId] as const,
  game: (id: string) => ["community", "game", id] as const,
  statistics: (id: string) => ["competition-statistics", id] as const,
  lineups: (id: string) => ["competition-lineups", id] as const,
  forecasts: (id: string) => ["competition-forecasts", id] as const,
  matchForecast: (id: string, matchKey: string, games: string) => ["match-forecast", id, matchKey, games] as const,
  heroBuilds: (id: string, heroId: string) => ["competition-hero-builds", id, heroId] as const,
  playerStatistics: (id: string) => ["player-statistics", id] as const,
  itemShops: ["community", "item-shops"] as const,
}

const read = <T>(path: string, signal: AbortSignal) => communityRequest<T>(path, { signal })

/** Read every public page so filtering and match grouping never silently omit later pages. */
const readPages = <T>(path: string, signal: AbortSignal, cache?: RequestCache) =>
  communityGetAll<T>(path, { signal, cache })

/**
 * Every published competition in one short answer, for lists and searches: a competition that is on, to come or over
 * for less than a month and a half comes with its schedule and tables; an older one only with what tells its champion.
 */
export const competitionCardsQuery = queryOptions({
  queryKey: tournamentKeys.cards,
  queryFn: ({ signal }) =>
    read<{ items: CompetitionView[] }>("/competitions/cards", signal).then((answer) =>
      competitionsPlayerNames(answer.items),
    ),
  staleTime: 60_000,
  retry: 1,
})

/**
 * Every published competition with all of its matches, however old. Only the schedule of every tournament reads it: it
 * is ten times the size of the cards.
 */
export const competitionSchedulesQuery = queryOptions({
  queryKey: tournamentKeys.schedules,
  queryFn: ({ signal }) =>
    readPages<CompetitionView>("/competitions?detail=LIST", signal).then(competitionsPlayerNames),
  staleTime: 60_000,
  retry: 1,
})

/** Who plays now: the teams of the last year with their people, and the voices of the broadcasts. */
export const competitionSceneQuery = queryOptions({
  queryKey: tournamentKeys.scene,
  queryFn: ({ signal }) => read<CompetitionScene>("/competitions/scene", signal).then(scenePlayerNames),
  staleTime: 5 * 60_000,
  retry: 1,
})

export const competitionQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.competition(id),
    queryFn: ({ signal }) =>
      read<CompetitionView>(`/competitions/${encodeURIComponent(id)}`, signal).then(competitionPlayerNames),
    staleTime: 60_000,
    retry: 1,
  })

/** Every published competition of a team, as the lists show it. */
/** The logos a team used before, oldest first; a team that is gone, or was never there, has none. */
export const teamFormerLogosQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.teamFormerLogos(id),
    queryFn: ({ signal }) =>
      read<{ items: FormerLogo[] }>(`/teams/${encodeURIComponent(id)}/former-logos`, signal).then(
        (answer) => answer.items,
        (error: unknown) => {
          if (error instanceof ApiError && error.status === 404) return []
          throw error
        },
      ),
    staleTime: 5 * 60_000,
    retry: 1,
  })

export const teamCompetitionsQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.teamCompetitions(id),
    queryFn: ({ signal }) =>
      readPages<CompetitionView>(`/competitions?detail=LIST&teamId=${encodeURIComponent(id)}`, signal).then(
        competitionsPlayerNames,
      ),
    staleTime: 60_000,
    retry: 1,
  })

/** Every published competition of a circuit, as the lists show it. */
export const circuitCompetitionsQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.circuitCompetitions(id),
    queryFn: ({ signal }) =>
      readPages<CompetitionView>(`/competitions?detail=LIST&circuitPageId=${encodeURIComponent(id)}`, signal).then(
        competitionsPlayerNames,
      ),
    staleTime: 5 * 60_000,
    retry: 1,
  })

/**
 * A main event and its published parts, such as its wildcard or show matches, as the lists show them. The page of the
 * event and the page of each part read the same family.
 */
export const eventFamilyQuery = (mainEventId: string) =>
  queryOptions({
    queryKey: tournamentKeys.eventFamily(mainEventId),
    queryFn: ({ signal }) =>
      readPages<CompetitionView>(`/competitions?detail=LIST&mainEventId=${encodeURIComponent(mainEventId)}`, signal),
    staleTime: 5 * 60_000,
    retry: 1,
  })

/** Every published competition that registered a player, whole: the rosters say with which team. */
export const playerCompetitionsQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.playerCompetitions(id),
    queryFn: ({ signal }) =>
      readPages<CompetitionView>(`/competitions?playerId=${encodeURIComponent(id)}`, signal).then(
        competitionsProfileNames,
      ),
    staleTime: 60_000,
    retry: 1,
  })

/** Where a player without competitions is read now: a profile merged into another keeps its old links that way. */
export const playerAddressQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.playerAddress(id),
    queryFn: ({ signal }) => read<PlayerAddress>(`/players/${encodeURIComponent(id)}/address`, signal),
    staleTime: 5 * 60_000,
    retry: 1,
  })

/** Every published competition that names a person in its broadcast or its teams' staff, whole. */
export const personCompetitionsQuery = (pageId: string) =>
  queryOptions({
    queryKey: tournamentKeys.personCompetitions(pageId),
    queryFn: ({ signal }) =>
      readPages<CompetitionView>(`/competitions?personPageId=${encodeURIComponent(pageId)}`, signal).then(
        competitionsPlayerNames,
      ),
    staleTime: 60_000,
    retry: 1,
  })

/** Who takes part in published competitions, for a list that keeps loading as the reader scrolls. */
export const participantsQuery = (kind: CompetitionParticipant["kind"], q = "", size = 24) =>
  infiniteQueryOptions({
    queryKey: tournamentKeys.participants(kind, q, size),
    initialPageParam: 0,
    queryFn: ({ signal, pageParam }): Promise<PageSlice<CompetitionParticipant>> =>
      read<PageSlice<CompetitionParticipant>>(
        `/competitions/participants?${new URLSearchParams({ kind, ...(q ? { q } : {}), page: String(pageParam), size: String(size) })}`,
        signal,
      ).then(participantsPlayerNames),
    getNextPageParam: nextPageOf,
    staleTime: 60_000,
    retry: 1,
  })

/** The published games of a match; `inPlay` asks the service past the browser's cache, for a match being played. */
export const matchGamesQuery = (seriesId?: string | null, inPlay = false) =>
  queryOptions({
    queryKey: tournamentKeys.seriesGames(seriesId),
    queryFn: ({ signal }) =>
      readPages<PublishedGame>(
        `/games?seriesId=${encodeURIComponent(seriesId!)}`,
        signal,
        inPlay ? "no-cache" : undefined,
      ).then(gamesPlayerNames),
    enabled: !!seriesId,
    staleTime: 60_000,
    retry: 1,
  })
/** What the published games of a competition add up to; a competition without any answers with zeros. */
export const statisticsQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.statistics(id),
    queryFn: ({ signal }) => read<CompetitionStatistics>(`/competitions/${encodeURIComponent(id)}/statistics`, signal),
    staleTime: 5 * 60_000,
    retry: 1,
  })

/** Who picked and banned what in every published game of a competition, all in one answer. */
export const lineupsQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.lineups(id),
    queryFn: ({ signal }) =>
      read<CompetitionLineups>(`/competitions/${encodeURIComponent(id)}/lineups`, signal).then(lineupsPlayerNames),
    staleTime: 5 * 60_000,
    retry: 1,
  })

/** Who is likelier to win each match of a competition. */
export const forecastsQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.forecasts(id),
    queryFn: ({ signal }) => read<CompetitionForecasts>(`/competitions/${encodeURIComponent(id)}/forecasts`, signal),
    staleTime: 5 * 60_000,
    retry: 1,
  })

/**
 * What to expect of a match. `games` names its games as they were last published: a match being played is asked about
 * again when a draft or a result comes in, and shows what was known until the answer is there.
 */
export const matchForecastQuery = (id: string, matchKey: string, games: string) =>
  queryOptions({
    queryKey: tournamentKeys.matchForecast(id, matchKey, games),
    queryFn: ({ signal }) =>
      read<MatchForecastAnswer>(
        `/competitions/${encodeURIComponent(id)}/matches/${encodeURIComponent(matchKey)}/forecast`,
        signal,
      ),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: 1,
  })

/** What the published games a player sat in add up to, in every competition. */
export const playerStatisticsQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.playerStatistics(id),
    queryFn: ({ signal }) => read<PlayerStatistics>(`/players/${encodeURIComponent(id)}/statistics`, signal),
    staleTime: 5 * 60_000,
    retry: 1,
  })

/** What a hero was played with in a competition. */
export const heroBuildsQuery = (id: string, heroId: string) =>
  queryOptions({
    queryKey: tournamentKeys.heroBuilds(id, heroId),
    queryFn: ({ signal }) =>
      read<HeroBuilds>(`/competitions/${encodeURIComponent(id)}/heroes/${encodeURIComponent(heroId)}/builds`, signal),
    staleTime: 5 * 60_000,
    retry: 1,
  })

/**
 * The shop group and the recipe of every item the game sells now, by which a build gathers its boots and puts an item
 * it stopped short of under the one it becomes. Names are not read from it, so one language serves every reader.
 */
export const itemShopQuery = queryOptions({
  queryKey: tournamentKeys.itemShops,
  queryFn: ({ signal }) => read<Catalog>(`/catalog?${new URLSearchParams({ region: "VN", locale: "vi-VN" })}`, signal),
  select: itemShops,
  staleTime: 60 * 60_000,
  gcTime: 60 * 60_000,
  retry: 1,
  meta: { storedAnswer: "stream-item-shops@1" },
})

export const gameQuery = (id: string) =>
  queryOptions({
    queryKey: tournamentKeys.game(id),
    queryFn: ({ signal }) => read<PublishedGame>(`/games/${encodeURIComponent(id)}`, signal).then(gamePlayerNames),
    staleTime: 60_000,
    retry: 1,
  })
