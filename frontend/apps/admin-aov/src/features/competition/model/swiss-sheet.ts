import type {
  CompetitionPlan,
  CompetitionStage,
  CompetitionSlot,
  PlannedMatch,
  ResolvedMatch,
} from "@aov/community-contracts"

/*
 * A Swiss stage as the organizer's draw sheet lays it out, for editing: a column a round, each with the groups of the
 * teams that share a record, the records that end a team's stage between them. Unlike Stream's sheet it reads the
 * draft plan as it is being typed, so a team picked into a side counts at once, and it says which teams a group still
 * waits for: those holding its record before the round that are not paired in it yet.
 */

export type SheetSide = "a" | "b"
export type SheetMatch = {
  match: PlannedMatch
  a: string | null
  b: string | null
  scoreA: number | null
  scoreB: number | null
  winner: SheetSide | null
}
export type SheetGroup = {
  won: number
  lost: number
  /** How many matches the group holds once everyone of it is paired. */
  capacity: number
  matches: SheetMatch[]
  /** Teams holding the record before the round that no match of the round names yet, best suggestions for a side. */
  waiting: string[]
}
export type SheetExit = { won: number; lost: number; ends: "ON" | "OUT"; places: number; teams: string[] }
export type SheetColumn = { round: number | null; on: SheetExit[]; groups: SheetGroup[]; out: SheetExit[] }
export type SwissSheet = {
  need: number
  rounds: number
  teams: string[]
  columns: SheetColumn[]
  /** The teams some match of each round already names. */
  paired: Map<number, Set<string>>
  /** Each team's record ("won-lost") before each round, from the matches decided until then. */
  before: Map<number, Map<string, string>>
}

const ELIMINATION = ["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION"]
export const recordKey = (won: number, lost: number) => `${won}-${lost}`

/** Who plays a side: the team the draft names, else the one the saved series names. */
export function sideTeam(match: PlannedMatch, side: SheetSide, resolved?: ResolvedMatch | null): string | null {
  const slot: CompetitionSlot = match[side]
  if (slot.type === "TEAM" && slot.teamId) return slot.teamId
  return (side === "a" ? resolved?.teamAId : resolved?.teamBId) ?? null
}

function sheetMatch(match: PlannedMatch, resolved?: ResolvedMatch | null): SheetMatch {
  const [a, b] = [sideTeam(match, "a", resolved), sideTeam(match, "b", resolved)]
  const [scoreA, scoreB] = [resolved?.scoreA ?? null, resolved?.scoreB ?? null]
  const winner = scoreA != null && scoreB != null && scoreA !== scoreB ? (scoreA > scoreB ? "a" : "b") : null
  return { match, a, b, scoreA, scoreB, winner }
}

/**
 * Whether a stage is played on records: no league, no elimination bracket, no side fed by another match, three rounds
 * or more, and no team twice in one round.
 */
export function playedOnRecords(
  stage: CompetitionStage,
  matches: readonly PlannedMatch[],
  resolved: ReadonlyMap<string, ResolvedMatch>,
) {
  if (stage.format === "ROUND_ROBIN" || ELIMINATION.includes(stage.format)) return false
  const own = matches.filter((match) => match.stageCode === stage.code)
  if (own.some((match) => match.a.type === "WINNER" || match.a.type === "LOSER")) return false
  if (own.some((match) => match.b.type === "WINNER" || match.b.type === "LOSER")) return false
  const rounds = new Map<number, string[]>()
  for (const match of own) {
    const row = resolved.get(match.key)
    const teams = [sideTeam(match, "a", row), sideTeam(match, "b", row)].filter((team) => team != null)
    rounds.set(match.round, [...(rounds.get(match.round) ?? []), ...teams])
  }
  return rounds.size >= 3 && [...rounds.values()].every((teams) => new Set(teams).size === teams.length)
}

/** The sheet of a stage played on records, or null for any other stage. */
export function swissSheet(
  plan: Pick<CompetitionPlan, "matches" | "entrants">,
  stage: CompetitionStage,
  resolved: Map<string, ResolvedMatch>,
): SwissSheet | null {
  if (!playedOnRecords(stage, plan.matches, resolved)) return null
  const matches = plan.matches
    .filter((match) => match.stageCode === stage.code)
    .map((match) => sheetMatch(match, resolved.get(match.key)))
  const rounds = Math.max(...matches.map(({ match }) => match.round))
  const need = Math.floor(rounds / 2) + 1
  const entered = plan.entrants.filter((entry) => entry.status !== "WITHDRAWN").map((entry) => entry.teamId)
  const own = stage.teamIds?.length ? stage.teamIds : entered
  const named = matches.flatMap(({ a, b }) => [a, b]).filter((team) => team != null)
  const teams = [...new Set([...own, ...named])]

  // How many teams reach each record, halving every group into its winners and its losers.
  const reach = new Map<string, number>([[recordKey(0, 0), teams.length]])
  for (let played = 0; played < rounds; played++) {
    for (let won = Math.min(played, need - 1); won >= 0; won--) {
      const lost = played - won
      if (lost >= need) continue
      const count = reach.get(recordKey(won, lost)) ?? 0
      reach.set(recordKey(won + 1, lost), (reach.get(recordKey(won + 1, lost)) ?? 0) + Math.floor(count / 2))
      reach.set(recordKey(won, lost + 1), (reach.get(recordKey(won, lost + 1)) ?? 0) + Math.floor(count / 2))
    }
  }

  // Each team's record before every round, from the matches decided in the rounds before it.
  const records = new Map(teams.map((team) => [team, { won: 0, lost: 0 }]))
  const before = new Map<number, Map<string, string>>()
  const paired = new Map<number, Set<string>>()
  for (let round = 1; round <= rounds; round++) {
    before.set(round, new Map([...records].map(([team, { won, lost }]) => [team, recordKey(won, lost)])))
    const ofRound = matches.filter(({ match }) => match.round === round)
    paired.set(round, new Set(ofRound.flatMap(({ a, b }) => [a, b]).filter((team) => team != null)))
    for (const { a, b, winner } of ofRound) {
      if (!winner) continue
      const [up, down] = winner === "a" ? [a, b] : [b, a]
      if (up) records.get(up)!.won++
      if (down) records.get(down)!.lost++
    }
  }

  const exits = (ends: "ON" | "OUT", decidedIn: number): SheetExit[] => {
    const found: SheetExit[] = []
    for (let other = 0; other < need; other++) {
      const [won, lost] = ends === "ON" ? [need, other] : [other, need]
      if (won + lost !== decidedIn) continue
      const places = reach.get(recordKey(won, lost)) ?? 0
      const holding = [...records].filter(([, record]) => record.won === won && record.lost === lost)
      if (places || holding.length) found.push({ won, lost, ends, places, teams: holding.map(([team]) => team) })
    }
    return ends === "ON" ? found.sort((x, y) => x.lost - y.lost) : found.sort((x, y) => y.won - x.won)
  }

  const columns: SheetColumn[] = []
  for (let round = 1; round <= rounds + 1; round++) {
    const groups: SheetGroup[] = []
    if (round <= rounds) {
      const played = round - 1
      for (let won = Math.min(played, need - 1); won >= 0; won--) {
        const lost = played - won
        const places = reach.get(recordKey(won, lost)) ?? 0
        if (lost >= need || !places) continue
        groups.push({ won, lost, capacity: Math.floor(places / 2), matches: [], waiting: [] })
      }
      const known = before.get(round)!
      const recordOf = (team: string | null) => (team ? (known.get(team) ?? recordKey(0, 0)) : null)
      const open: SheetMatch[] = []
      // A match goes to the group of the teams it names, as soon as one side is known; the rest fill the groups in
      // the order the plan lists them, the best record first.
      for (const entry of matches.filter(({ match }) => match.round === round)) {
        const record = recordOf(entry.a) ?? recordOf(entry.b)
        const group = groups.find((candidate) => recordKey(candidate.won, candidate.lost) === record)
        if (group && group.matches.length < group.capacity) group.matches.push(entry)
        else open.push(entry)
      }
      for (const entry of open) {
        const group = groups.find((candidate) => candidate.matches.length < candidate.capacity) ?? groups.at(-1)
        group?.matches.push(entry)
      }
      const taken = paired.get(round)!
      for (const group of groups)
        group.waiting = teams.filter(
          (team) => !taken.has(team) && (known.get(team) ?? recordKey(0, 0)) === recordKey(group.won, group.lost),
        )
    }
    columns.push({
      round: round <= rounds ? round : null,
      on: exits("ON", round - 1),
      groups,
      out: exits("OUT", round - 1),
    })
  }
  return { need, rounds, teams, columns, paired, before }
}

/** The plan's matches with one side of one match set to a team, or back to waiting for one when `teamId` is null. */
export function withSideTeam(matches: PlannedMatch[], key: string, side: SheetSide, teamId: string | null) {
  return matches.map((match) => {
    if (match.key !== key) return match
    const slot: CompetitionSlot = teamId
      ? { type: "TEAM", teamId }
      : { type: "TBD", label: match[side].type === "TBD" ? (match[side].label ?? null) : null }
    return { ...match, [side]: slot }
  })
}
