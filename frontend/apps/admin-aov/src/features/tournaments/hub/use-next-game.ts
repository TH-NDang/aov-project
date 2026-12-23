import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { competitionApi, competitionKeys } from "@/features/competition/competition-api"
import { useTournamentGames, useTournamentSeries } from "@/features/esports/data/use-esports-data"
import { recordingYear } from "@/features/esports/model/recording-eras"
import { nextPlace, recordingBoard } from "@/features/esports/model/recording-board"
import { recordingPath } from "@/features/esports/pages/esports-shell"

/**
 * The first game of a tournament that still lacks something, with where it is recorded: the one its own recording board
 * goes on with. Undefined while that is read, null when every game played so far is complete. It reads what the page of
 * the tournament reads, so going there afterwards asks for nothing again.
 */
export function useNextGame(actorKey: string, { id, content }: DocumentView<TournamentContent>) {
  const series = useTournamentSeries(id)
  const games = useTournamentGames(id)
  const plan = useQuery({ queryKey: competitionKeys.plan(actorKey, id), queryFn: () => competitionApi.read(id) })
  return useMemo(() => {
    if (!series.data || !games.data) return undefined
    const board = recordingBoard({
      series: series.data,
      games: games.data,
      year: recordingYear(content),
      now: Date.now(),
      videosLost: !!content.videosLost,
    })
    const place = nextPlace(board, null)
    if (!place) return null
    const { teamAId, teamBId } = place.record.content
    const nameOf = (teamId: string) => {
      const team = plan.data?.content.teams[teamId]
      return team?.shortName || team?.name
    }
    const [first, second] = [nameOf(teamAId), nameOf(teamBId)]
    return {
      to: recordingPath(id, place.record.id, { game: place.gameId, step: place.step, edit: true }),
      name: first && second ? `${first} gặp ${second}, ván ${place.number}` : `Ván ${place.number}`,
    }
  }, [id, content, series.data, games.data, plan.data])
}
