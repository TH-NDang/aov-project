import type { CompetitionPlan, PlannedMatch, ResolvedMatch } from "./competition.ts"
import {
  matchPay,
  placeShare,
  prizeOrder,
  prizeTotal,
  scorePay,
  scoreTables,
  tableOf,
  type ScoreTable,
} from "./prize-lines.ts"
import { stageLegs } from "./stage-legs.ts"

/** A match that has ended: who won it and who lost it, with the games of each. */
type Ended = { winner: string; loser: string; won: number; lost: number }

/**
 * How a match ended, once a side has won the games its best-of needs. A draw, a score the plan contradicts, or a side
 * that is not a team yet ends nothing.
 */
function ended(match: PlannedMatch, row: ResolvedMatch | undefined): Ended | null {
  const a = row?.teamAId || match.a.teamId
  const b = row?.teamBId || match.b.teamId
  const scoreA = row?.scoreA
  const scoreB = row?.scoreB
  if (!row?.consistent || !a || !b || scoreA == null || scoreB == null || scoreA === scoreB) return null
  if (Math.max(scoreA, scoreB) < Math.floor(match.bestOf / 2) + 1) return null
  return scoreA > scoreB
    ? { winner: a, loser: b, won: scoreA, lost: scoreB }
    : { winner: b, loser: a, won: scoreB, lost: scoreA }
}

/** A score table with the matches it pays for. */
export type PaidTable = ScoreTable & {
  /** The matches of the stage, or of the leg, it pays for, and how many of them have ended. */
  matches: number
  ended: number
  /** What the ended matches paid, and what the others will pay together, at least and at most. */
  paid: number
  least: number
  most: number
}

/** What a team has been paid: for its place, and by each table for the matches it has ended. */
export type TeamMoney = {
  teamId: string
  /** The place it finished in, as the final table writes it, such as "5–6"; null while that is not known. */
  place: string | null
  byPlace: number
  /** By table, in the order of the ledger's tables. */
  byTable: number[]
  total: number
  /** The matches it has won and lost of those the tables pay for. */
  won: number
  lost: number
}

/**
 * The prize money of a competition, worked out from its lines and its results: the score tables with their matches,
 * each team's money, and the sums.
 */
export type PrizeLedger = {
  tables: PaidTable[]
  /** Every entrant, then any other team a match or a place names, in the plan's order. */
  teams: TeamMoney[]
  /** The money of every place line, and of the places known so far. */
  places: { total: number; paid: number }
  /** The money of the award lines; `whole` is false where an award is paid to each of its players. */
  awards: { total: number; whole: boolean }
  /** The money the tables pay: for the matches ended, and for the others, at least and at most. */
  matches: { paid: number; least: number; most: number }
  /** Everything together; `whole` is false while a sum depends on what is still to come or is not written. */
  total: { least: number; most: number; whole: boolean }
}

/**
 * Works out the prize money of a competition from the lines of its plan: places pay the teams that hold them, as
 * `places` says they finished (`placeShare`), and each match a table pays for pays its winner and its loser the
 * amounts of the score it ended with, each from that side.
 */
export function prizeLedger(
  plan: Pick<CompetitionPlan, "prizes" | "stages" | "matches" | "entrants">,
  resolved: ResolvedMatch[],
  places: ReadonlyMap<string, string> = new Map(),
): PrizeLedger {
  const lines = plan.prizes ?? []
  const order = prizeOrder(lines)
  const tables: PaidTable[] = scoreTables(lines).map((table) => ({
    ...table,
    matches: 0,
    ended: 0,
    paid: 0,
    least: 0,
    most: 0,
  }))
  const teams = new Map<string, TeamMoney>()
  const team = (teamId: string) => {
    let money = teams.get(teamId)
    if (!money) {
      money = { teamId, place: null, byPlace: 0, byTable: tables.map(() => 0), total: 0, won: 0, lost: 0 }
      teams.set(teamId, money)
    }
    return money
  }
  for (const entrant of plan.entrants) team(entrant.teamId)
  const rows = new Map(resolved.map((row) => [row.key, row]))
  for (const stage of plan.stages) {
    if (!tables.some((table) => table.stageCode === stage.code)) continue
    const legs = stageLegs(stage, plan.matches)
    for (const match of plan.matches) {
      if (match.stageCode !== stage.code) continue
      const table = tableOf(tables, stage.code, legs.legOf(match.key))
      if (!table) continue
      const index = tables.indexOf(table)
      table.matches += 1
      const end = ended(match, rows.get(match.key))
      if (!end) {
        const pay = matchPay(table, match.bestOf)
        table.least += pay.least
        table.most += pay.most
        continue
      }
      table.ended += 1
      const [winner, loser] = [team(end.winner), team(end.loser)]
      const [forWinner, forLoser] = [scorePay(table, end.won, end.lost), scorePay(table, end.lost, end.won)]
      winner.byTable[index] += forWinner
      loser.byTable[index] += forLoser
      winner.won += 1
      loser.lost += 1
      table.paid += forWinner + forLoser
    }
  }
  let placesPaid = 0
  for (const [teamId, place] of places) {
    const money = team(teamId)
    money.place = place
    money.byPlace = placeShare(order.places, place)
    placesPaid += money.byPlace
  }
  for (const money of teams.values()) money.total = money.byPlace + money.byTable.reduce((sum, value) => sum + value, 0)
  const placesTotal = prizeTotal(order.places).sum
  const awards = prizeTotal(order.awards)
  const matches = {
    paid: tables.reduce((sum, table) => sum + table.paid, 0),
    least: tables.reduce((sum, table) => sum + table.least, 0),
    most: tables.reduce((sum, table) => sum + table.most, 0),
  }
  const settled = placesTotal + awards.sum + matches.paid
  return {
    tables,
    teams: [...teams.values()],
    places: { total: placesTotal, paid: placesPaid },
    awards: { total: awards.sum, whole: awards.whole },
    matches,
    total: {
      least: settled + matches.least,
      most: settled + matches.most,
      whole: awards.whole && matches.least === matches.most,
    },
  }
}
