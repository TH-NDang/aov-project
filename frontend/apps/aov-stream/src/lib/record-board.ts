import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { labelStep } from "@aov/community-contracts/match-steps"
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
 * The round of each match of a stage: the one its label names where every label names one, as imported plans keep it
 * ("Round 3 · FS vs ANK" in its label, every match numbered round 1), else the round of the plan.
 */
export function stageRounds(entries: CompetitionMatch[]): (entry: CompetitionMatch) => number {
  const named = entries.length > 0 && entries.every(({ match }) => labelStep(match.label)?.kind === "ROUND")
  return named ? ({ match }) => labelStep(match.label)!.number : ({ match }) => match.round
}

/**
 * Whether the pairings of a stage follow the records of its teams: not every two of them meet, and each round after the
 * first pairs teams that came to it on one record, some of them having played already. A round with a match still open
 * leaves the records after it unknown, so the rounds after it say nothing.
 */
function pairedOnRecords(entries: CompetitionMatch[], roundOf: (entry: CompetitionMatch) => number) {
  const teams = new Set(entries.flatMap((entry) => [teamOf(entry, "a"), teamOf(entry, "b")]).filter(Boolean))
  const pairs = new Set(
    entries.flatMap((entry) => {
      const [a, b] = [teamOf(entry, "a"), teamOf(entry, "b")]
      return a && b ? [[a, b].sort().join(" ")] : []
    }),
  )
  if (pairs.size >= (teams.size * (teams.size - 1)) / 2) return false
  const records = new Map<string, string>()
  const recordOf = (team: string) => records.get(team) ?? "0-0"
  const order = [...new Set(entries.map(roundOf))].sort((x, y) => x - y)
  let shown = false
  for (const [index, round] of order.entries()) {
    const matches = entries.filter((entry) => roundOf(entry) === round)
    for (const entry of index ? matches : []) {
      const [a, b] = [teamOf(entry, "a"), teamOf(entry, "b")]
      if (!a || !b) continue
      if (recordOf(a) !== recordOf(b)) return false
      shown ||= recordOf(a) !== "0-0"
    }
    if (matches.some((entry) => matchWinner(entry) == null)) break
    for (const entry of matches) {
      const won = matchWinner(entry)!
      for (const side of ["a", "b"] as const) {
        const team = teamOf(entry, side)
        if (!team) continue
        const [wins, losses] = recordOf(team).split("-").map(Number) as [number, number]
        records.set(team, side === won ? `${wins + 1}-${losses}` : `${wins}-${losses + 1}`)
      }
    }
  }
  return shown
}

/**
 * Whether a stage is played on records, as a Swiss stage is: it is no bracket, no match of it names the one it comes
 * from, it has three rounds or more, and no team plays twice in one round. Who meets whom there follows from the
 * records, so the records are what a reader follows. A stage stored as a round robin counts only when its pairings
 * show it, as an imported Swiss stage is stored.
 */
export function playedOnRecords(view: CompetitionView, stage: CompetitionStage) {
  if (isElimination(stage)) return false
  const entries = stageMatches(view, stage)
  if (entries.some(({ match }) => match.a.matchKey || match.b.matchKey)) return false
  const roundOf = stageRounds(entries)
  const rounds = new Map<number, string[]>()
  for (const entry of entries) {
    const teams = [teamOf(entry, "a"), teamOf(entry, "b")].filter((team) => team != null)
    rounds.set(roundOf(entry), [...(rounds.get(roundOf(entry)) ?? []), ...teams])
  }
  if (rounds.size < 3 || [...rounds.values()].some((teams) => new Set(teams).size !== teams.length)) return false
  return stage.format !== "ROUND_ROBIN" || pairedOnRecords(entries, roundOf)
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
  const roundOf = stageRounds(entries)
  const rounds = Math.max(...entries.map(roundOf))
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
    entries.filter((entry) => roundOf(entry) === round).every((entry) => matchWinner(entry) != null)
  let done = 0
  while (done < rounds && decided(done + 1)) done++
  return {
    need,
    rounds,
    done,
    lanes: [...lanes.values()].sort((x, y) => y.won - x.won || x.lost - y.lost),
  }
}
