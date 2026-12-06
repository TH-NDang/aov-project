import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { playedOrder } from "@aov/community-contracts/match-honours"
import { bracketTeams } from "./bracket-journey.ts"
import { stageDrawing } from "./bracket-rounds.ts"
import { matchWinner } from "./competition-model.ts"
import { competitionMatches, type CompetitionMatch } from "./match-model.ts"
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

/** A match is over once it has a winner, or once all its games are played and it ends level, as a best of two can. */
function over(entry: CompetitionMatch) {
  const { scoreA, scoreB } = entry.result || {}
  return matchWinner(entry) != null || (scoreA != null && scoreB != null && scoreA + scoreB >= entry.match.bestOf)
}

/**
 * Every stage that has matches, the one in play first: the first not over yet, so a stage that is over gives its place
 * to the next one even before anyone has played in it. A stage counts as over once each of its matches is, or once a
 * later stage has a result. The stages over follow it, the one played last first, since it decides, then those still
 * ahead in the order they come. Once every stage is over, the one played last comes first.
 */
export function shownStages(view: CompetitionView): ShownStage[] {
  const { plan, standings } = view.content
  const played = playedOrder(
    plan.stages.filter((stage) => plan.matches.some((match) => match.stageCode === stage.code)),
    plan.matches,
  )
  const entries = competitionMatches([view])
  const decided = new Set(entries.filter((entry) => matchWinner(entry) != null).map(({ match }) => match.stageCode))
  const open = new Set(entries.filter((entry) => !over(entry)).map(({ match }) => match.stageCode))
  const blocks = besideEachOther(view, played)
  let begun = -1
  blocks.forEach((block, index) => {
    if (block.some((stage) => decided.has(stage.code))) begun = index
  })
  const now = blocks.findIndex((block, index) => index >= begun && block.some((stage) => open.has(stage.code)))
  const order =
    now < 0 ? [...blocks].reverse() : [blocks[now]!, ...blocks.slice(0, now).reverse(), ...blocks.slice(now + 1)]
  return order.flat().flatMap((stage): ShownStage[] => {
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
