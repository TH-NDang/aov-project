import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { drawnAsBracket, stageTeams } from "./podium.ts"
import { recordBoard } from "./record-board.ts"
import { settledPlaces } from "./settled-places.ts"
import { laterStages, standingGroups, tableOver } from "./standings-model.ts"

/** One team of a stage's results, in the stage's own order. */
export type StageResult = {
  teamId: string
  /**
   * What sets the team in that order: its place in the stage's table, its record in a stage played on records, as
   * a Swiss stage is ("3–1"), or, for a bracket, the place it finished the competition in ("5–6"); empty while
   * unknown.
   */
  mark: string
  /** Which of the three `mark` is. */
  kind: "rank" | "record" | "place"
  /** The matches it won and lost in the stage's table, where the mark is a rank. */
  record: { won: number; lost: number } | null
  /** Whether the stage sent the team on to a later one, put it out, or neither is known yet or ever will be. */
  on: boolean | null
}

/** The results of a stage, in groups where its table has them; `name` is null for a stage that is one list. */
export type StageResultGroup = { name: string | null; rows: StageResult[] }

/** The first place of a place or a range of places ("5–6" starts at 5); a team without one goes last. */
const firstPlace = (place: string | undefined) => {
  const value = Number.parseInt(place ?? "", 10)
  return Number.isFinite(value) ? value : Infinity
}

/**
 * Every team of a stage in the order the stage ranked them: a table by its places, group by group; a stage played on
 * records by its records, the best first; a bracket by the places its teams finished the competition in. Each team says
 * whether the stage took it on, which the last stage leaves open, as nothing comes after it.
 */
export function stageResults(view: CompetitionView, stage: CompetitionStage, now = Date.now()): StageResultGroup[] {
  const later = new Set(laterStages(view, stage.code).flatMap((next) => stageTeams(view, next)))
  const last = laterStages(view, stage.code).length === 0
  if (drawnAsBracket(view, stage)) {
    const places = settledPlaces(view, now)
    const teams = [...new Set(stageTeams(view, stage))]
    const rows = teams
      .map((teamId) => ({ teamId, place: places.get(teamId) }))
      .sort((a, b) => firstPlace(a.place) - firstPlace(b.place))
      .map(({ teamId, place }): StageResult => ({
        teamId,
        mark: place ?? "",
        kind: "place",
        record: null,
        on: last ? null : later.has(teamId) ? true : place ? false : null,
      }))
    return [{ name: null, rows }]
  }
  const board = recordBoard(view, stage, now)
  if (board) {
    const rows = [...board.lanes]
      .sort((a, b) => b.won - a.won || a.lost - b.lost)
      .flatMap((lane) =>
        lane.teams.map(({ id }): StageResult => ({
          teamId: id,
          mark: `${lane.won}–${lane.lost}`,
          kind: "record",
          record: null,
          on: lane.ends === "ON" ? true : lane.ends === "OUT" ? false : null,
        })),
      )
    return [{ name: null, rows }]
  }
  const table = view.content.standings.find((item) => item.stageCode === stage.code)
  if (!table) return []
  const over = tableOver(view, table)
  return standingGroups(view, table).map(({ name, rows }) => ({
    name,
    rows: rows.map((row): StageResult => ({
      teamId: row.teamId,
      mark: String(row.rank),
      kind: "rank",
      record: { won: row.won, lost: row.lost },
      on: last || !over ? (later.has(row.teamId) ? true : null) : later.has(row.teamId),
    })),
  }))
}
