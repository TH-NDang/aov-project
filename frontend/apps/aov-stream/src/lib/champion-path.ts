import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { playedOrder } from "@aov/community-contracts/match-honours"
import type { CompetitionMatch } from "./match-model.ts"
import { matchSides, type MatchSide } from "./match-schedule.ts"
import { drawnAsBracket } from "./podium.ts"
import { stageResults, type StageResult } from "./stage-results.ts"

/**
 * One step of a team's way through a competition: a stage played as a table or on records, told as the place or the
 * record it ended with, or one match of a bracket, told as the team and the team it met.
 */
export type PathStep =
  | { kind: "stage"; stage: CompetitionStage; result: StageResult }
  | { kind: "match"; stage: CompetitionStage; entry: CompetitionMatch; us: MatchSide; them: MatchSide }

/**
 * The way a team went through a competition, in the order the stages were played: each table or Swiss stage as one
 * step, and each match it played in a bracket, in the order played, as a step of its own.
 */
export function teamPath(view: CompetitionView, matches: CompetitionMatch[], teamId: string): PathStep[] {
  const steps: PathStep[] = []
  for (const stage of playedOrder(view.content.plan.stages, view.content.plan.matches)) {
    if (drawnAsBracket(view, stage)) {
      const played = matches
        .filter((entry) => entry.match.stageCode === stage.code)
        .map((entry) => ({ entry, sides: matchSides(entry) }))
        .filter(({ sides }) => sides.some((side) => side.teamId === teamId) && sides.some((side) => side.won))
        .sort((x, y) => Date.parse(x.entry.match.scheduledAt || "") - Date.parse(y.entry.match.scheduledAt || ""))
      for (const { entry, sides } of played) {
        const us = sides.find((side) => side.teamId === teamId)!
        steps.push({ kind: "match", stage, entry, us, them: sides.find((side) => side !== us)! })
      }
      continue
    }
    const result = stageResults(view, stage)
      .flatMap((group) => group.rows)
      .find((row) => row.teamId === teamId)
    if (result) steps.push({ kind: "stage", stage, result })
  }
  return steps
}
