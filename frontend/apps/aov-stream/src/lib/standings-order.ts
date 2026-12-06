import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { playedOrder } from "@aov/community-contracts/match-honours"
import { bracketTeams } from "./bracket-journey.ts"
import { stageDrawing } from "./bracket-rounds.ts"
import { matchWinner } from "./competition-model.ts"
import { competitionMatches } from "./match-model.ts"
import { standingGroups } from "./standings-model.ts"
import { steppedTable, type SteppedTable } from "./standings-steps.ts"

type Table = CompetitionView["content"]["standings"][number]

/** A stage as the standings show it: its table and the steps of it, or none, drawn then as its format is read. */
export type ShownStage = { stage: CompetitionStage; table: Table | null; stepped: SteppedTable | null }

const DAY = 24 * 60 * 60 * 1000

/** Stages played beside each other, such as the groups of an event: they begin within a day and overlap. */
function besideEachOther(view: CompetitionView, stages: CompetitionStage[]): CompetitionStage[][] {
  const { plan } = view.content
  const times = (code: string) =>
    plan.matches
      .filter((match) => match.stageCode === code)
      .map((match) => Date.parse(match.scheduledAt || ""))
      .filter((at) => !Number.isNaN(at))
  const blocks: { stages: CompetitionStage[]; from: number; to: number }[] = []
  for (const stage of stages) {
    const [from, to] = [Math.min(...times(stage.code)), Math.max(...times(stage.code))]
    const last = blocks.at(-1)
    if (last && from - last.from < DAY && from <= last.to) {
      last.stages.push(stage)
      last.to = Math.max(last.to, to)
    } else blocks.push({ stages: [stage], from, to })
  }
  return blocks.map((block) => [...block.stages].sort((x, y) => plan.stages.indexOf(x) - plan.stages.indexOf(y)))
}

/**
 * Every stage that has matches, the one played last first, since it decides. Once a stage has results,
 * the stages nobody has played in yet follow those that have, in the order they come: a bracket still empty does not
 * stand over the stage being played.
 */
export function shownStages(view: CompetitionView): ShownStage[] {
  const { plan, standings } = view.content
  const played = playedOrder(
    plan.stages.filter((stage) => plan.matches.some((match) => match.stageCode === stage.code)),
    plan.matches,
  )
  const decided = new Set(
    competitionMatches([view])
      .filter((entry) => matchWinner(entry) != null)
      .map(({ match }) => match.stageCode),
  )
  const blocks = besideEachOther(view, played).reverse()
  const begun = blocks.filter((block) => block.some((stage) => decided.has(stage.code)))
  const ahead = blocks.filter((block) => !begun.includes(block)).reverse()
  return (begun.length ? [...begun, ...ahead] : blocks).flat().flatMap((stage): ShownStage[] => {
    const table = standings.find((item) => item.stageCode === stage.code)
    // A round robin without its table yet still shows, by its rounds: the schedule has no other place for them.
    if (!table) return [{ stage, table: null, stepped: null }]
    return [{ stage, table, stepped: steppedTable(view, table) }]
  })
}

/** The teams of one stage, the one that went furthest first; groups beside each other by the rank of their teams. */
function stageTeams(view: CompetitionView, { stage, table }: ShownStage): string[] {
  if (!table) return bracketTeams(stageDrawing(view, stage))
  return standingGroups(view, table)
    .flatMap(({ rows }) => rows)
    .sort((x, y) => x.rank - y.rank)
    .map(({ teamId }) => teamId)
}

/** Every team of some stages once, each where the first of the stages it played in left it. */
export const teamOrder = (view: CompetitionView, stages: ShownStage[]): string[] => [
  ...new Set(stages.flatMap((shown) => stageTeams(view, shown))),
]
