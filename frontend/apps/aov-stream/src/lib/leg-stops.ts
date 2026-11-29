import type { CompetitionStage, PlannedMatch } from "@aov/community-contracts"
import { stageLegs } from "@aov/community-contracts/stage-legs"
import type { StandingStep } from "./standings-steps.ts"

/** A leg of a league among the steps of its table: the first and last step it takes, counted from 0. */
export type LegStop = {
  leg: number
  /** How many legs the league is played in. */
  count: number
  first: number
  last: number
  /** Whether every match of the leg has been played, so its last step is where it ended. */
  complete: boolean
}

/**
 * Where the legs of a round robin begin and end among the steps of its table, the first leg first. The legs come from
 * `stageLegs`, so a plan that numbers every match round 1 still splits where each pair meets again. A league of one
 * leg has none, and so has one whose steps mix the matches of two legs or whose legs overlap, as there is no single
 * step where one leg ends.
 */
export function legStops(
  stage: Pick<CompetitionStage, "code" | "format" | "legs">,
  matches: PlannedMatch[],
  steps: Pick<StandingStep, "matches" | "open">[],
): LegStop[] {
  if (stage.format !== "ROUND_ROBIN") return []
  const legs = stageLegs(stage, matches)
  if (legs.count < 2) return []
  const legOfStep = steps.map((step) => {
    const found = new Set(step.matches.map((key) => legs.legOf(key)))
    return found.size === 1 ? [...found][0] : undefined
  })
  if (legOfStep.some((leg) => leg == null)) return []
  const stops: LegStop[] = []
  for (const { number, matchKeys } of legs.legs) {
    const taken = legOfStep.flatMap((leg, index) => (leg === number ? [index] : []))
    if (!taken.length) continue
    const [first, last] = [taken[0]!, taken.at(-1)!]
    if (taken.length !== last - first + 1 || (stops.at(-1)?.last ?? -1) >= first) return []
    const listed = new Set(steps.slice(first, last + 1).flatMap((step) => step.matches))
    const complete = matchKeys.every((key) => listed.has(key)) && !steps[last]!.open
    stops.push({ leg: number, count: legs.count, first, last, complete })
  }
  return stops.length > 1 ? stops : []
}
