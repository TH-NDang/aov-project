import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { matchWinner } from "./competition-model.ts"
import { playDay } from "./match-days.ts"
import { competitionMatches, planZone, type CompetitionMatch } from "./match-model.ts"
import { playedOnRecords, recordBoard, stageRounds } from "./record-board.ts"

/** The matches of a group played on one day, as the organizer's sheet sets each day of a group apart. */
export type SwissSitting = {
  /** yyyy-mm-dd in the organizer's calendar; null for the matches that have no day yet, which come last. */
  day: string | null
  bestOf: number[]
  matches: CompetitionMatch[]
}
/** The matches of one round between the teams that share a record, as a draw sheet groups them: "Group 1-0". */
export type SwissGroup = {
  won: number
  lost: number
  matches: CompetitionMatch[]
  /** The best-of counts of its matches, fewest games first. */
  bestOf: number[]
  /** yyyy-mm-dd, in the organizer's calendar, earliest first. */
  days: string[]
  /** Its matches day by day, earliest first; one sitting where they share a day or have none. */
  sittings: SwissSitting[]
  /** The teams that hold the record and wait for a pairing in this round, while some of its matches have none. */
  waiting: string[]
}
/** A record that ends a team's stage, with the places it holds and the teams that have it. */
export type SwissExit = { won: number; lost: number; ends: "ON" | "OUT"; places: number; teams: string[] }
/** One column of the map: the records decided by the round before it, and the groups of its round. */
export type SwissColumn = { round: number | null; on: SwissExit[]; groups: SwissGroup[]; out: SwissExit[] }
export type SwissMap = { need: number; rounds: number; columns: SwissColumn[] }

const key = (won: number, lost: number) => `${won}-${lost}`
const sideTeam = (entry: CompetitionMatch, side: "a" | "b") =>
  (side === "a" ? entry.result?.teamAId : entry.result?.teamBId) || entry.match[side].teamId || null

/**
 * A stage played on records laid out as its organizer's draw sheet does: a column a round, each holding the groups of
 * teams that share a record, the records that end a team's stage between them. How many teams each record holds follows
 * from the number of teams, so the groups stand before anyone is paired. A match whose two teams are known goes to the
 * group of their record; the rest fill the groups in the order the plan lists them, the best record first.
 */
export function swissMap(view: CompetitionView, stage: CompetitionStage): SwissMap | null {
  if (!playedOnRecords(view, stage)) return null
  const board = recordBoard(view, stage)
  if (!board) return null
  const { need, rounds } = board
  const zone = planZone(view.content.plan)
  const entries = competitionMatches([view]).filter(({ match }) => match.stageCode === stage.code)
  const roundOf = stageRounds(entries)
  const everyone = board.lanes.flatMap((lane) => lane.teams.map(({ id }) => id))
  const teams = everyone.length

  // How many teams reach each record, halving every group into its winners and its losers.
  const reach = new Map<string, number>([[key(0, 0), teams]])
  for (let played = 0; played < rounds; played++) {
    for (let won = Math.min(played, need - 1); won >= 0; won--) {
      const lost = played - won
      if (lost >= need) continue
      const count = reach.get(key(won, lost)) ?? 0
      reach.set(key(won + 1, lost), (reach.get(key(won + 1, lost)) ?? 0) + Math.floor(count / 2))
      reach.set(key(won, lost + 1), (reach.get(key(won, lost + 1)) ?? 0) + Math.floor(count / 2))
    }
  }

  // Each team's record before every round, from the matches decided in the rounds before it.
  const records = new Map<string, { won: number; lost: number }>()
  const before = new Map<number, Map<string, string>>()
  for (let round = 1; round <= rounds; round++) {
    before.set(round, new Map([...records].map(([team, { won, lost }]) => [team, key(won, lost)])))
    for (const entry of entries.filter((entry) => roundOf(entry) === round)) {
      const won = matchWinner(entry)
      if (!won) continue
      const winner = sideTeam(entry, won)
      const loser = sideTeam(entry, won === "a" ? "b" : "a")
      for (const [team, field] of [
        [winner, "won"],
        [loser, "lost"],
      ] as const) {
        if (!team) continue
        const record = records.get(team) ?? { won: 0, lost: 0 }
        record[field]++
        records.set(team, record)
      }
    }
  }

  const exits = (ends: "ON" | "OUT", decidedIn: number): SwissExit[] => {
    const found: SwissExit[] = []
    for (let other = 0; other < need; other++) {
      const [won, lost] = ends === "ON" ? [need, other] : [other, need]
      if (won + lost !== decidedIn) continue
      const places = reach.get(key(won, lost)) ?? 0
      const holding = [...records].filter(([, record]) => record.won === won && record.lost === lost)
      if (places || holding.length) found.push({ won, lost, ends, places, teams: holding.map(([team]) => team) })
    }
    return ends === "ON" ? found.sort((x, y) => x.lost - y.lost) : found.sort((x, y) => y.won - x.won)
  }

  const columns: SwissColumn[] = []
  for (let round = 1; round <= rounds + 1; round++) {
    const groups: SwissGroup[] = []
    if (round <= rounds) {
      const played = round - 1
      for (let won = Math.min(played, need - 1); won >= 0; won--) {
        const lost = played - won
        if (lost >= need || !(reach.get(key(won, lost)) ?? 0)) continue
        groups.push({ won, lost, matches: [], bestOf: [], days: [], sittings: [], waiting: [] })
      }
      const capacity = (group: SwissGroup) => Math.floor((reach.get(key(group.won, group.lost)) ?? 0) / 2)
      const known = before.get(round)!
      const open: CompetitionMatch[] = []
      for (const entry of entries.filter((entry) => roundOf(entry) === round)) {
        const [a, b] = [sideTeam(entry, "a"), sideTeam(entry, "b")]
        const record =
          a && b && (known.get(a) ?? key(0, 0)) === (known.get(b) ?? key(0, 0)) && (known.get(a) ?? key(0, 0))
        const group = record && groups.find((candidate) => key(candidate.won, candidate.lost) === record)
        if (group) group.matches.push(entry)
        else open.push(entry)
      }
      for (const entry of open) {
        const group = groups.find((candidate) => candidate.matches.length < capacity(candidate)) ?? groups.at(-1)
        group?.matches.push(entry)
      }
      const paired = new Set(
        entries
          .filter((entry) => roundOf(entry) === round)
          .flatMap((entry) => [sideTeam(entry, "a"), sideTeam(entry, "b")])
          .filter((team) => team != null),
      )
      for (const group of groups) {
        if (group.matches.some((entry) => !sideTeam(entry, "a") || !sideTeam(entry, "b")))
          group.waiting = everyone.filter(
            (team) => (known.get(team) ?? key(0, 0)) === key(group.won, group.lost) && !paired.has(team),
          )
        group.bestOf = [...new Set(group.matches.map(({ match }) => match.bestOf))].sort((x, y) => x - y)
        group.days = [...new Set(group.matches.flatMap((entry) => playDay(entry, zone) ?? []))].sort()
        const sittings = new Map<string | null, CompetitionMatch[]>(
          [...group.days, null].map((day) => [day, [] as CompetitionMatch[]]),
        )
        for (const entry of group.matches) sittings.get(playDay(entry, zone))!.push(entry)
        group.sittings = [...sittings]
          .filter(([, matches]) => matches.length)
          .map(([day, matches]) => ({
            day,
            matches,
            bestOf: [...new Set(matches.map(({ match }) => match.bestOf))].sort((x, y) => x - y),
          }))
      }
    }
    columns.push({
      round: round <= rounds ? round : null,
      on: exits("ON", round - 1),
      groups,
      out: exits("OUT", round - 1),
    })
  }
  return { need, rounds, columns }
}

/** Whether a group holds a team: the team plays one of its matches, or waits in it to be paired. */
export function groupHolds(group: SwissGroup, team: string) {
  return (
    group.waiting.includes(team) ||
    group.matches.some((entry) => sideTeam(entry, "a") === team || sideTeam(entry, "b") === team)
  )
}

/**
 * Where a team stands on the sheet now: the last frame that holds it, the group of the round it plays or waits in, or
 * the record that ended its stage. Null for a team the sheet does not hold.
 */
export function swissPlace(map: SwissMap, team: string): { column: number; record: string } | null {
  for (let column = map.columns.length - 1; column >= 0; column--) {
    const { on, groups, out } = map.columns[column]!
    const exit = [...on, ...out].find(({ teams }) => teams.includes(team))
    if (exit) return { column, record: key(exit.won, exit.lost) }
    const group = groups.find((candidate) => groupHolds(candidate, team))
    if (group) return { column, record: key(group.won, group.lost) }
  }
  return null
}
