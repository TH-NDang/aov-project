import type { PrizeLine } from "./competition.ts"

/** Lanes a lineup award names, one player each. */
export const LINEUP_ROLES = 5

/** The first and last place a line pays, such as [5, 6] for "5-6"; null for an award or a place that does not read. */
export function placeSpan(place?: string | null): [number, number] | null {
  const found = place?.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/)
  if (!found) return null
  const first = Number(found[1])
  const last = Number(found[2] ?? found[1])
  return first >= 1 && last >= first ? [first, last] : null
}

/**
 * The games a line pays a team for ending a match with, won then lost, such as [3, 1] for "3-1"; null for a line of a
 * place or an award.
 */
export function lineScore(line: Pick<PrizeLine, "score">): readonly [number, number] | null {
  const found = line.score?.trim().match(/^(\d)\s*[-–]\s*(\d)$/)
  if (!found) return null
  const won = Number(found[1])
  const lost = Number(found[2])
  return won + lost > 0 ? [won, lost] : null
}

/**
 * How many times a line of a place or an award is paid: once a place of its range, once a role of an award paid per
 * role, else once. An award paid to each of its players, whose number the line does not say, gives null, and so does
 * the score of a match, paid each time a match ends so.
 */
export function prizeTimes(line: PrizeLine): number | null {
  const span = placeSpan(line.place)
  if (span) return span[1] - span[0] + 1
  if (lineScore(line)) return null
  if (line.each === "ROLE") return LINEUP_ROLES
  if (line.each === "PLAYER") return null
  return 1
}

/**
 * The money the lines of places and awards pay in all, and whether that is all of it: an award paid to each of its
 * players is left out of the sum. The scores of matches are left to `prizeLedger`, which knows the matches.
 */
export function prizeTotal(lines: PrizeLine[]) {
  let sum = 0
  let whole = true
  for (const line of lines) {
    if (lineScore(line)) continue
    const times = prizeTimes(line)
    if (times == null) whole = false
    else sum += times * line.amount
  }
  return { sum, whole }
}

/** The places in place order, the awards as listed, then the scores of matches. */
export function prizeOrder(lines: PrizeLine[]) {
  const places = lines
    .filter((line) => placeSpan(line.place))
    .sort((a, b) => placeSpan(a.place)![0] - placeSpan(b.place)![0])
  const awards = lines.filter((line) => !placeSpan(line.place) && !lineScore(line))
  return { places, awards, scores: lines.filter((line) => lineScore(line)) }
}

/**
 * What a place pays each team that holds it: the amounts of the places it spans, shared by its teams, so that two
 * teams at "5-6" each take the line of "5-6", and four at "5-8" share the lines of "5-6" and "7-8". A place no line
 * covers pays nothing.
 */
export function placeShare(lines: PrizeLine[], place?: string | null): number {
  const span = placeSpan(place)
  if (!span) return 0
  let sum = 0
  for (let at = span[0]; at <= span[1]; at += 1) {
    const line = lines.find((item) => {
      const covers = placeSpan(item.place)
      return covers && covers[0] <= at && at <= covers[1]
    })
    sum += line?.amount ?? 0
  }
  return sum / (span[1] - span[0] + 1)
}

/**
 * What a stage pays for the scores its matches end with: in one leg of it, or, with `leg` null, in each of its legs
 * that has no lines of its own.
 */
export type ScoreTable = { stageCode: string; leg: number | null; lines: PrizeLine[] }

/** From the widest win to the widest loss, a longer match first where two are as wide: 3-0, 3-1, 3-2, 2-3, 1-3, 0-3. */
const byScore = (a: PrizeLine, b: PrizeLine) => {
  const [x, y] = [lineScore(a)!, lineScore(b)!]
  return y[0] - y[1] - (x[0] - x[1]) || y[0] + y[1] - (x[0] + x[1])
}

/** The score lines as tables, in the order their first lines come. */
export function scoreTables(lines: PrizeLine[]): ScoreTable[] {
  const tables: ScoreTable[] = []
  for (const line of lines) {
    if (!lineScore(line) || !line.stageCode) continue
    const leg = line.leg ?? null
    let table = tables.find((item) => item.stageCode === line.stageCode && item.leg === leg)
    if (!table) tables.push((table = { stageCode: line.stageCode, leg, lines: [] }))
    table.lines.push(line)
  }
  for (const table of tables) table.lines.sort(byScore)
  return tables
}

/** The table a match of a stage's leg is paid by: the leg's own, else the stage's for every leg. */
export function tableOf<Table extends ScoreTable>(tables: Table[], stageCode: string, leg: number | undefined) {
  return (
    tables.find((table) => table.stageCode === stageCode && table.leg === leg) ??
    tables.find((table) => table.stageCode === stageCode && table.leg == null)
  )
}

/** What a table pays a team that ends a match with these games, won then lost; nothing without a line for them. */
export function scorePay(table: ScoreTable, won: number, lost: number): number {
  return table.lines.find((line) => lineScore(line)?.[0] === won && lineScore(line)?.[1] === lost)?.amount ?? 0
}

/** The games a best-of ends with: the winner's, and each count of the loser's, as 3-0, 3-1 and 3-2 for a BO5. */
export function bestOfScores(bestOf: number): [number, number][] {
  const wins = Math.floor(Math.max(bestOf, 1) / 2) + 1
  const most = Math.min(wins - 1, Math.max(bestOf, 1) - wins)
  return Array.from({ length: most + 1 }, (_, lost) => [wins, lost])
}

/**
 * What a match of a best-of pays its two teams together under a table, the least and the most over the scores it can
 * end with. They are the same where every score splits one amount, as most organizers announce it.
 */
export function matchPay(table: ScoreTable, bestOf: number) {
  const pays = bestOfScores(bestOf).map(([won, lost]) => scorePay(table, won, lost) + scorePay(table, lost, won))
  return { least: Math.min(...pays), most: Math.max(...pays) }
}
