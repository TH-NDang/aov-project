import { readBracket, type BracketResult } from "./bracket-results.ts"
import type { CompetitionPlan, CompetitionStage, PlannedMatch } from "./competition"
import type { CompetitionType } from "./index"
import type { TitleText } from "./match-titles"

/**
 * Stages in the order they are played: by the earliest dated match of each, since imported plans do not store them in
 * that order. Stages without a dated match follow, in the plan's order.
 */
export function playedOrder<T extends Pick<CompetitionStage, "code">>(stages: T[], matches: PlannedMatch[]): T[] {
  const first = new Map<string, number>()
  for (const match of matches) {
    const at = match.scheduledAt ? Date.parse(match.scheduledAt) : NaN
    if (Number.isNaN(at)) continue
    first.set(match.stageCode, Math.min(first.get(match.stageCode) ?? Infinity, at))
  }
  return stages
    .map((stage, index) => ({ stage, index, at: first.get(stage.code) ?? Infinity }))
    .sort((a, b) => a.at - b.at || a.index - b.index)
    .map(({ stage }) => stage)
}

/**
 * The final of a competition: the one match that ends the bracket of the stage played last, nobody going on from it and
 * not one for a place. Null where that stage is a league, separate matches, or a bracket with several ends, such as a
 * qualifier that sends several teams on. `result` says, as each app does, who played a match and who won it: the
 * bracket of an imported plan, which links nothing, is read from the teams' ways through it.
 */
export function finalMatchKey(
  plan: Pick<CompetitionPlan, "stages" | "matches">,
  result: (match: PlannedMatch) => BracketResult,
): string | null {
  const played = plan.stages.filter((stage) => plan.matches.some((match) => match.stageCode === stage.code))
  const last = playedOrder(played, plan.matches).at(-1)
  if (!last || last.format === "ROUND_ROBIN") return null
  const { ends } = readBracket(plan.matches.filter((match) => match.stageCode === last.code).map(result))
  const finals = ends.filter((end) => end.lane !== "place")
  return finals.length === 1 ? finals[0]!.match.key : null
}

/**
 * What the best player of a whole match is called: the Player of the Match, and in the final of a competition the
 * Finals MVP. The best player of one game stays its MVP.
 */
export type MatchHonour = "POTM" | "FMVP"

/** The honour of the match `key`, given the key of its competition's final; a show match has no final. */
export const matchHonour = (key: string, finalKey: string | null, type?: CompetitionType | null): MatchHonour =>
  key === finalKey && type !== "SHOWMATCH" ? "FMVP" : "POTM"

/** What an honour's short form stands for, and one line on what it means. */
export function honourWords(honour: MatchHonour, text: TitleText) {
  return honour === "FMVP"
    ? {
        long: "Finals MVP",
        more: text("Tuyển thủ xuất sắc nhất trận chung kết của giải.", "The best player of the competition's final."),
      }
    : {
        long: "Player of the Match",
        more: text("Tuyển thủ xuất sắc nhất cả trận, qua mọi ván.", "The best player across every game of the match."),
      }
}
