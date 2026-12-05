import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { roundsGrid } from "@aov/community-contracts/bracket-layout"
import { bracketResult, stageBracket, type BracketLayout } from "./bracket-model.ts"
import { isElimination } from "./competition-model.ts"
import { competitionMatches } from "./match-model.ts"

/**
 * The drawing of a stage without a table: its bracket, or its rounds beside each other where the plan ties no match to
 * another, as in a Swiss stage. Who meets whom there follows from the records of the teams, not from a match before.
 */
export function stageDrawing(view: CompetitionView, stage: CompetitionStage): BracketLayout {
  const entries = competitionMatches([view]).filter(({ match }) => match.stageCode === stage.code)
  const tied = entries.some(({ match }) => match.a.matchKey || match.b.matchKey)
  return tied || isElimination(stage) ? stageBracket(view, stage.code) : roundsGrid(entries, bracketResult)
}
