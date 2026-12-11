import { useMemo } from "react"
import { useQueries } from "@tanstack/react-query"
import type { DocumentView, TeamContent, TournamentContent } from "@aov/community-contracts"
import { playerName } from "@aov/ui/lib/player-name"
import { useGamePatches } from "@/features/esports/data/use-esports-data"
import { tournamentApi, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { dataIssues, type DataIssue } from "./data-checks"
import type { Workspace } from "./parts"
import { useRosterPlayers } from "./use-roster-players"

/** The data faults Admin sees in a tournament, and the names they are worded with. */
export type DataIssues = {
  issues: DataIssue[]
  /** True while something a fault is read from is still on its way. */
  checking: boolean
  teamName: (id: string) => string
  nickname: (playerId: string) => string
}

export function useDataIssues(
  ws: Pick<Workspace, "entry" | "access" | "plan" | "resolved" | "teams" | "series" | "rosters" | "loaded" | "games">,
  record?: DocumentView<TournamentContent>,
): DataIssues {
  const staff = record?.content.staff
  const players = useRosterPlayers(ws.entry.id, ws.access.actorKey, ws.rosters.length > 0)
  const patchScopes = useGamePatches(ws.entry.id)
  // Staff may stand under a team that does not play here; its name is read on its own.
  const unknownTeams = [...new Set((staff ?? []).map((line) => line.teamId))].filter((id) => !ws.teams[id])
  const extraTeams = useQueries({
    queries: unknownTeams.map((id) => ({
      queryKey: tournamentKeys.one("teams", ws.access.actorKey, id),
      queryFn: ({ signal }: { signal: AbortSignal }) => tournamentApi.read("teams", id, signal),
      staleTime: 60_000,
    })),
  })
  const teams: Record<string, TeamContent | undefined> = { ...ws.teams }
  extraTeams.forEach((query, index) => (teams[unknownTeams[index]!] = query.data?.content))
  const namesRead = extraTeams.filter((query) => query.data).length
  const { plan, rosters, series, games, resolved } = ws
  const found = useMemo(
    () =>
      dataIssues({
        plan,
        staff: staff ?? [],
        rosters,
        series,
        games,
        teams,
        players: players.data,
        patchScopes: patchScopes.data,
        resolved,
        tournament: record?.content,
      }),
    // The teams are a new object on every render: what it holds changes with the plan's teams and the names read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan, staff, rosters, series, games, ws.teams, namesRead, players.data, patchScopes.data, resolved, record],
  )
  return {
    // An empty roster or schedule that is still on its way is no fault.
    issues: ws.loaded ? found : NONE,
    checking: !ws.loaded || (players.isPending && rosters.length > 0),
    teamName: (id) => teams[id]?.name ?? "đội không rõ",
    nickname: (id) => playerName(players.data?.get(id)?.nickname) ?? "Tuyển thủ chưa rõ tên",
  }
}

const NONE: DataIssue[] = []
