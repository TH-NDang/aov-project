import type { CompetitionPlan, CompetitionStage, PrizeLine } from "@aov/community-contracts"
import { bestOfScores } from "@aov/community-contracts/prize-lines"

/**
 * The tables of prize money by the score of a match, as Admin edits them: a stage, one leg of it or all, and what each
 * score a match of it can end with pays each side. The lines stay in the plan's one list of prize lines, each table's
 * together.
 */

/** A table: its stage, and its leg from 1, or null for every leg without a table of its own. */
export type ScoreTableKey = { stageCode: string; leg: number | null }

/** Whether a line is a score of a match, rather than a place or an award. */
export const isScoreLine = (line: PrizeLine) => line.score != null

export const inTable = (line: PrizeLine, key: ScoreTableKey) =>
  isScoreLine(line) && line.stageCode === key.stageCode && (line.leg ?? null) === key.leg

/** The tables the lines hold, in the order of their first lines. */
export function scoreTableKeys(lines: PrizeLine[]): ScoreTableKey[] {
  const keys: ScoreTableKey[] = []
  for (const line of lines) {
    if (!isScoreLine(line) || !line.stageCode) continue
    const key = { stageCode: line.stageCode, leg: line.leg ?? null }
    if (!keys.some((item) => item.stageCode === key.stageCode && item.leg === key.leg)) keys.push(key)
  }
  return keys
}

/** The scores a match of a best-of ends with, the winner's then the loser's, as ["3-1", "1-3"]. */
export const scorePairs = (bestOf: number): [string, string][] =>
  bestOfScores(bestOf).map(([won, lost]) => [`${won}-${lost}`, `${lost}-${won}`])

/** The best-ofs the matches of a stage are played to, shortest first: the stage's own and any a match of it names. */
export function stageBestOfs(plan: Pick<CompetitionPlan, "stages" | "matches">, stageCode: string): number[] {
  const own = plan.stages.find((stage) => stage.code === stageCode)?.bestOf ?? 1
  const named = plan.matches.filter((match) => match.stageCode === stageCode).map((match) => match.bestOf)
  return [...new Set([own, ...named])].sort((a, b) => a - b)
}

/** What a table pays a side ending a match with a score; nothing where it has no line for it. */
export const scoreAmount = (lines: PrizeLine[], key: ScoreTableKey, score: string) =>
  lines.find((line) => inTable(line, key) && line.score === score)?.amount ?? 0

/**
 * The lines of a table for a stage played to `bestOfs`: one for each side of each score its matches end with, paying
 * what `from` paid for the same score, else nothing.
 */
export function tableLines(key: ScoreTableKey, bestOfs: number[], from: PrizeLine[] = []): PrizeLine[] {
  return bestOfs
    .flatMap(scorePairs)
    .flat()
    .map((score) => ({
      stageCode: key.stageCode,
      leg: key.leg,
      score,
      amount: from.find((line) => line.score === score)?.amount ?? 0,
    }))
}

/** The lines with a table's lines swapped for `next`, where its first line stood, or at the end; [] drops the table. */
export function withTable(lines: PrizeLine[], key: ScoreTableKey, next: PrizeLine[]): PrizeLine[] {
  const at = lines.findIndex((line) => inTable(line, key))
  const rest = lines.filter((line) => !inTable(line, key))
  const index = at < 0 ? rest.length : lines.slice(0, at).filter((line) => !inTable(line, key)).length
  return [...rest.slice(0, index), ...next, ...rest.slice(index)]
}

/** The lines with one score of a table paying `amount`. */
export function withScore(lines: PrizeLine[], key: ScoreTableKey, score: string, amount: number): PrizeLine[] {
  const own = lines.filter((line) => inTable(line, key))
  const next = own.some((line) => line.score === score)
    ? own.map((line) => (line.score === score ? { ...line, amount } : line))
    : [...own, { stageCode: key.stageCode, leg: key.leg, score, amount }]
  return withTable(lines, key, next)
}

/** The table a new one starts as: every leg of the first stage without a table, else of one without such a table. */
export function nextTableKey(stages: Pick<CompetitionStage, "code">[], keys: ScoreTableKey[]): ScoreTableKey | null {
  const stage =
    stages.find((item) => !keys.some((key) => key.stageCode === item.code)) ??
    stages.find((item) => !keys.some((key) => key.stageCode === item.code && key.leg == null))
  return stage ? { stageCode: stage.code, leg: null } : null
}
