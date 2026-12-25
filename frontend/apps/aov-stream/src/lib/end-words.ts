import { bracketRoundName } from "./bracket-model.ts"
import { stageName } from "./match-labels.ts"
import { matchRound } from "./match-schedule.ts"
import type { TeamEnd } from "./podium.ts"

/**
 * Where a stage left a team, in words: through, out in a round of the bracket, out of a table at its place, or out of
 * a stage played on records, which a finished competition names.
 */
export function teamEndWords(
  end: TeamEnd,
  finished: boolean,
  text: (vi: string, en: string) => string,
  locale: string,
): string {
  if (end.ends === "through") return text("Đi tiếp", "Through")
  const round = end.round ? bracketRoundName(end.round, locale) : end.out && matchRound(end.out, locale)
  if (round) return text(`Dừng ở ${round}`, `Out in ${round}`)
  const stage = stageName(end.stage.name)
  if (end.rank != null) return text(`Hạng ${end.rank} ở ${stage}`, `Place ${end.rank} in ${stage}`)
  return finished ? text(`Dừng ở ${stage}`, `Out in ${stage}`) : text("Bị loại", "Out")
}
