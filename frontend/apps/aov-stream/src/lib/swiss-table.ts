import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { competitionMatches, type CompetitionMatch } from "./match-model.ts"
import type { Meeting, Meetings } from "./meetings-model.ts"
import { stageRounds, type RecordBoard } from "./record-board.ts"

/** What a team did in one round of a stage played on records, or what it still has to do there. */
export type SwissCell =
  /** Its match of the round: played, being played or to come. */
  | { kind: "MATCH"; round: number; meeting: Meeting }
  /** A round it is still to play, not paired yet. */
  | { kind: "AHEAD"; round: number }
  /** The rounds it no longer plays once its record took it on or put it out, as one cell from `round`. */
  | { kind: "DONE"; round: number; span: number; ends: "ON" | "OUT" }

export type SwissRow = {
  team: string
  won: number
  lost: number
  /** Games won and lost in the matches decided. */
  gameWins: number
  gameLosses: number
  ends: "ON" | "OUT" | null
  /** The first and the last place its record holds: the teams on one record share them. */
  places: [number, number]
  playing: boolean
  cells: SwissCell[]
  /** Its first match in the stage it went on to, once the team is known there, and whom it meets, once known. */
  next: { entry: CompetitionMatch; opponentId: string | null } | null
}

/** A stage played on records as a table: a row a team, the best record first, a column a round. */
export type SwissTable = { rounds: number; need: number; rows: SwissRow[] }

const sideTeam = ({ match, result }: CompetitionMatch, side: "a" | "b") =>
  (side === "a" ? result?.teamAId : result?.teamBId) || match[side].teamId || null

const startOf = ({ match }: CompetitionMatch) => Date.parse(match.scheduledAt || match.day || "") || Infinity

/** The first match of each team in the stages after this one, as the plan orders its stages, and whom it meets. */
function nextMatches(view: CompetitionView, stage: CompetitionStage): Map<string, NonNullable<SwissRow["next"]>> {
  const { stages } = view.content.plan
  const later = new Set(stages.slice(stages.findIndex(({ code }) => code === stage.code) + 1).map(({ code }) => code))
  const firsts = new Map<string, NonNullable<SwissRow["next"]>>()
  const entries = competitionMatches([view])
    .filter(({ match }) => later.has(match.stageCode))
    .sort((x, y) => startOf(x) - startOf(y) || x.match.round - y.match.round)
  for (const entry of entries)
    for (const side of ["a", "b"] as const) {
      const team = sideTeam(entry, side)
      if (team && !firsts.has(team)) firsts.set(team, { entry, opponentId: sideTeam(entry, side === "a" ? "b" : "a") })
    }
  return firsts
}

/**
 * A stage played on records read as a table, as the board of its records holds it: the teams by their records, the best
 * first, then by the games they won and lost; each round's match beside, or the round still to come, or one cell for
 * the rounds after its stage ended. `rank` orders teams the games leave level, such as the service's table of the stage.
 */
export function swissTable(
  view: CompetitionView,
  stage: CompetitionStage,
  board: RecordBoard,
  meetings: Meetings,
  rank: (team: string) => number = () => 0,
): SwissTable {
  const entries = competitionMatches([view]).filter(({ match }) => match.stageCode === stage.code)
  const roundOf = stageRounds(entries)
  const next = nextMatches(view, stage)
  const rows = board.lanes.flatMap((lane) =>
    lane.teams.map(({ id, playing }) => {
      const own = meetings.get(id) ?? []
      const decided = own.filter(({ won }) => won != null)
      const byRound = new Map(own.map((meeting) => [roundOf(meeting.entry), meeting]))
      const last = Math.max(0, ...byRound.keys())
      const cells: SwissCell[] = []
      for (let round = 1; round <= board.rounds; round++) {
        const meeting = byRound.get(round)
        if (meeting) cells.push({ kind: "MATCH", round, meeting })
        else if (lane.ends && round > last) {
          cells.push({ kind: "DONE", round, span: board.rounds - round + 1, ends: lane.ends })
          break
        } else cells.push({ kind: "AHEAD", round })
      }
      return {
        team: id,
        won: lane.won,
        lost: lane.lost,
        gameWins: decided.reduce((sum, { own }) => sum + (own ?? 0), 0),
        gameLosses: decided.reduce((sum, { rival }) => sum + (rival ?? 0), 0),
        ends: lane.ends,
        places: [0, 0] as [number, number],
        playing,
        cells,
        next: lane.ends === "ON" ? (next.get(id) ?? null) : null,
      }
    }),
  )
  const record = (row: SwissRow) => `${row.won}-${row.lost}`
  rows.sort(
    (x, y) =>
      y.won - x.won ||
      x.lost - y.lost ||
      y.gameWins - y.gameLosses - (x.gameWins - x.gameLosses) ||
      y.gameWins - x.gameWins ||
      rank(x.team) - rank(y.team),
  )
  // Records stand together once sorted, so the first team on one opens its places.
  for (const row of rows) {
    const first = rows.findIndex((other) => record(other) === record(row))
    row.places = [first + 1, first + rows.filter((other) => record(other) === record(row)).length]
  }
  return { rounds: board.rounds, need: board.need, rows }
}
