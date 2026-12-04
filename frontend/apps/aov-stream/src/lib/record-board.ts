import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { isElimination, matchUnderway, matchWinner } from "./competition-model.ts"
import { competitionMatches, type CompetitionMatch } from "./match-model.ts"

/** The teams that share one record, such as all those on one win and no loss. */
export type RecordLane = {
  won: number
  lost: number
  /** Whether the record takes its teams on or puts them out, or neither yet. */
  ends: "ON" | "OUT" | null
  teams: { id: string; playing: boolean }[]
}

/** A stage played on records, as a Swiss stage is, read as the lanes of the records its teams have now. */
export type RecordBoard = {
  /** The wins that take a team on, which are also the losses that put it out: a majority of the rounds. */
  need: number
  rounds: number
  /** The last round whose every match is decided; 0 before the first one is over. */
  done: number
  lanes: RecordLane[]
}

type Side = "a" | "b"

const teamOf = ({ match, result }: CompetitionMatch, side: Side) =>
  (side === "a" ? result?.teamAId : result?.teamBId) || match[side].teamId || null

const stageMatches = (view: CompetitionView, stage: Pick<CompetitionStage, "code">) =>
  competitionMatches([view]).filter(({ match }) => match.stageCode === stage.code)

/**
 * Whether a stage is played on records, as a Swiss stage is: it is no table and no bracket, no match of it names the
 * one it comes from, it has three rounds or more, and no team plays twice in one round. Who meets whom there follows
 * from the records, so the records are what a reader follows.
 */
export function playedOnRecords(view: CompetitionView, stage: CompetitionStage) {
  if (stage.format === "ROUND_ROBIN" || isElimination(stage)) return false
  const entries = stageMatches(view, stage)
  if (entries.some(({ match }) => match.a.matchKey || match.b.matchKey)) return false
  const rounds = new Map<number, string[]>()
  for (const entry of entries) {
    const teams = [teamOf(entry, "a"), teamOf(entry, "b")].filter((team) => team != null)
    rounds.set(entry.match.round, [...(rounds.get(entry.match.round) ?? []), ...teams])
  }
  return rounds.size >= 3 && [...rounds.values()].every((teams) => new Set(teams).size === teams.length)
}

/**
 * The records of the teams of a stage played on records, best first, each with the teams that have it and whether one
 * of them is playing now. A team that has not played yet stands on no win and no loss.
 */
export function recordBoard(view: CompetitionView, stage: CompetitionStage, now = Date.now()): RecordBoard | null {
  if (!playedOnRecords(view, stage)) return null
  const entries = stageMatches(view, stage)
  const named = entries.flatMap((entry) => [teamOf(entry, "a"), teamOf(entry, "b")]).filter((team) => team != null)
  const own = stage.teamIds?.length ? stage.teamIds : view.content.plan.entrants.map(({ teamId }) => teamId)
  const teams = [...new Set([...own, ...named])]
  const records = new Map(teams.map((team) => [team, { won: 0, lost: 0 }]))
  const playing = new Set<string>()
  for (const entry of entries) {
    const won = matchWinner(entry)
    if (won) {
      const lost: Side = won === "a" ? "b" : "a"
      const [winner, loser] = [teamOf(entry, won), teamOf(entry, lost)]
      if (winner) records.get(winner)!.won++
      if (loser) records.get(loser)!.lost++
    } else if (matchUnderway(entry, now)) {
      for (const side of ["a", "b"] as const) {
        const team = teamOf(entry, side)
        if (team) playing.add(team)
      }
    }
  }
  const rounds = Math.max(...entries.map(({ match }) => match.round))
  const need = Math.floor(rounds / 2) + 1
  const lanes = new Map<string, RecordLane>()
  for (const [id, { won, lost }] of records) {
    const key = `${won}-${lost}`
    const ends = won >= need ? "ON" : lost >= need ? "OUT" : null
    const lane = lanes.get(key) ?? { won, lost, ends, teams: [] }
    lane.teams.push({ id, playing: playing.has(id) })
    lanes.set(key, lane)
  }
  const decided = (round: number) =>
    entries.filter(({ match }) => match.round === round).every((entry) => matchWinner(entry) != null)
  let done = 0
  while (done < rounds && decided(done + 1)) done++
  return {
    need,
    rounds,
    done,
    lanes: [...lanes.values()].sort((x, y) => y.won - x.won || x.lost - y.lost),
  }
}
