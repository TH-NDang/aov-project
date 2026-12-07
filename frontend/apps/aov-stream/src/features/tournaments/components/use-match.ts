import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useParams } from "react-router"
import { matchInPlay } from "@aov/ui/lib/match-in-play"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionMatches, findSeriesMatch, matchSeriesId, orderedMatchGames } from "../../../lib/match-model"
import { settledGamesAt } from "../../../lib/series-model"
import { matchNeighbours } from "../../../lib/neighbours"
import { competitionQuery, matchGamesQuery } from "../../../lib/tournament-api"
import { useNow } from "../../../lib/use-now"
import { matchHeadOf, seriesHeadOf } from "./match-head"
import { matchStatus } from "./match-row"

/**
 * How often the games of a match being played are read again, past the browser's cache: Admin publishes what is recorded
 * of its broadcast a few seconds after it is saved, and it shows here a few seconds after that.
 */
const IN_PLAY_READ_MS = 5_000
/** How long a match whose games already settle it is still read, for the last touches to their records. */
const SETTLED_READ_MS = 10 * 60_000

/** A match read from its competition's plan, or from its games when it is opened by its series alone. */
export function useMatch() {
  const { languageTag } = useStreamLocale()
  const now = useNow()
  const { id, matchKey, seriesId } = useParams()
  const competition = useQuery({ ...competitionQuery(id || ""), enabled: !!id })
  const planned = useMemo(
    () => competition.data && competitionMatches([competition.data]).find((entry) => entry.match.key === matchKey),
    [competition.data, matchKey],
  )
  const linkedSeriesId = seriesId || (planned && matchSeriesId(planned))
  const games = useQuery(matchGamesQuery(linkedSeriesId))
  const first = games.data?.[0]
  const linked = useQuery({ ...competitionQuery(first?.series.tournamentId || ""), enabled: !id && !!first })
  const found = useMemo(
    () => (linked.data && seriesId ? findSeriesMatch(linked.data, seriesId) : undefined),
    [linked.data, seriesId],
  )
  const entry = planned || found
  const live = !!entry && matchStatus(entry, now) === "LIVE"
  // Admin's own window (an hour early, a score short of a win), wider than the live mark: what is saved keeps showing.
  // A page open when the score is entered does not read it, so games that settle the match stop it once they are quiet.
  const settledAt = useMemo(
    () => (entry && games.data ? settledGamesAt(games.data, entry.match.bestOf) : null),
    [entry, games.data],
  )
  const inPlay =
    !!entry &&
    matchInPlay(
      {
        scheduledAt: entry.match.scheduledAt,
        bestOf: entry.match.bestOf,
        scoreA: entry.result?.scoreA,
        scoreB: entry.result?.scoreB,
      },
      now,
    ) &&
    !(settledAt != null && now - settledAt > SETTLED_READ_MS)
  // The same games once more, as whether the match is on is only known from them where it is opened by its series.
  useQuery({ ...matchGamesQuery(linkedSeriesId, inPlay), refetchInterval: inPlay && IN_PLAY_READ_MS })
  const series = entry ? entry.competition.content.series[matchSeriesId(entry) || ""] : first?.series
  const list = useMemo(
    () => (linkedSeriesId ? orderedMatchGames(games.data || [], linkedSeriesId) : []),
    [games.data, linkedSeriesId],
  )
  const beside = useMemo(
    () => (entry ? matchNeighbours(competitionMatches([entry.competition]), entry.match.key) : null),
    [entry],
  )
  return {
    entry,
    live,
    beside,
    series,
    games,
    list,
    linkedSeriesId,
    loading: id ? competition.isPending : games.isPending,
    retry: () => void (id ? competition.refetch() : games.refetch()),
    tournamentId: id || first?.series.tournamentId,
    competitionName: entry?.competition.content.tournament.name || first?.tournament.name,
    head: entry ? matchHeadOf(entry, languageTag) : first ? seriesHeadOf(first, languageTag) : null,
    scheduledAt: entry ? entry.match.scheduledAt : first?.series.scheduledAt,
  }
}

export type Match = ReturnType<typeof useMatch>
