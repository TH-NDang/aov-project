import {
  planSteps,
  stageLegs,
  type CompetitionStage,
  type PlannedMatch,
  type ResolvedMatch,
  type StepKind,
} from "@aov/community-contracts"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import { hasScore } from "../workspace/model"

/** One box of the compact schedule: a round, week or match day, a day, or every match of a stage without steps. */
export type RoundBox = {
  key: string
  kind: StepKind | "ALL"
  number: number
  /** The days of its matches where the event is held, yyyy-mm-dd, the first one first. */
  days: string[]
  /** Its matches in playing order. */
  matches: PlannedMatch[]
  scored: number
}

/** One leg of a league as the leg filter offers it. */
export type LegSummary = {
  leg: number
  count: number
  keys: Set<string>
  total: number
  scored: number
  /** The first and last day it is played on, yyyy-mm-dd; absent while none of its matches has a time. */
  first?: string
  last?: string
  /** How many boxes it fills, and what they count. */
  boxes: number
  kind: RoundBox["kind"]
}

const startOf = (match: PlannedMatch) => Date.parse(match.scheduledAt || "") || Infinity
const playingOrder = (x: PlannedMatch, y: PlannedMatch) => startOf(x) - startOf(y) || x.key.localeCompare(y.key)

/**
 * The matches of a stage laid out as boxes, a round to a box, so imported plans that number every match round 1 still
 * read by the rounds their labels name. The rounds are worked out from every match of the stage, so a filter never
 * renumbers them; only the matches `shown` names fill the boxes, and an empty box is left out.
 */
export function roundBoxes(
  stageCode: string,
  matches: PlannedMatch[],
  timeZone: string,
  resolved: Map<string, ResolvedMatch>,
  shown?: Set<string>,
): RoundBox[] {
  const own = matches.filter((match) => match.stageCode === stageCode).sort(playingOrder)
  const dayOf = (match: PlannedMatch) => (match.scheduledAt ? dayKeyInZone(match.scheduledAt, timeZone) : null)
  const steps = planSteps(own, (match) => match, dayOf)
  const boxes: Omit<RoundBox, "days" | "scored">[] = steps.length
    ? steps.map(({ key, kind, number, items }) => ({ key, kind, number, matches: [...items].sort(playingOrder) }))
    : [{ key: "all", kind: "ALL", number: 0, matches: own }]
  return boxes
    .map((box) => {
      const list = shown ? box.matches.filter((match) => shown.has(match.key)) : box.matches
      return {
        ...box,
        matches: list,
        days: [...new Set(list.flatMap((match) => dayOf(match) ?? []))].sort(),
        scored: list.filter((match) => hasScore(resolved.get(match.key))).length,
      }
    })
    .filter((box) => box.matches.length > 0)
}

/**
 * The legs of a round robin played more than once, each with how far its scores are and the days it spans; none for a
 * stage of one leg or of another format. The legs come from `stageLegs`, so they split where each pair meets again.
 */
export function legSummaries(
  stage: Pick<CompetitionStage, "code" | "format" | "legs">,
  matches: PlannedMatch[],
  timeZone: string,
  resolved: Map<string, ResolvedMatch>,
): LegSummary[] {
  if (stage.format !== "ROUND_ROBIN") return []
  const legs = stageLegs(stage, matches)
  if (legs.count < 2) return []
  return legs.legs.map(({ number, matchKeys }) => {
    const keys = new Set(matchKeys)
    const boxes = roundBoxes(stage.code, matches, timeZone, resolved, keys)
    const days = boxes.flatMap((box) => box.days).sort()
    return {
      leg: number,
      count: legs.count,
      keys,
      total: keys.size,
      scored: matchKeys.filter((key) => hasScore(resolved.get(key))).length,
      first: days[0],
      last: days.at(-1),
      boxes: boxes.length,
      kind: boxes[0]?.kind ?? "ALL",
    }
  })
}

/** One part of a league's schedule: a leg of a league played more than once, else every round of the stage. */
export type BoxPart = { key: string; leg?: LegSummary; boxes: RoundBox[] }

/**
 * A league's boxes split by leg, the legs in playing order, so a league played twice reads as its first leg, then its
 * second; one part of every box for a league played once. Only the matches `shown` names fill the boxes, and a part
 * they leave empty is left out.
 */
export function boxParts(
  stage: Pick<CompetitionStage, "code" | "format" | "legs">,
  matches: PlannedMatch[],
  timeZone: string,
  resolved: Map<string, ResolvedMatch>,
  shown?: Set<string>,
): BoxPart[] {
  const legs = legSummaries(stage, matches, timeZone, resolved)
  const parts: BoxPart[] = legs.length
    ? legs.map((leg) => ({
        key: `leg-${leg.leg}`,
        leg,
        boxes: roundBoxes(stage.code, matches, timeZone, resolved, shown ? within(leg.keys, shown) : leg.keys),
      }))
    : [{ key: "all", boxes: roundBoxes(stage.code, matches, timeZone, resolved, shown) }]
  return parts.filter((part) => part.boxes.length > 0)
}

const within = (keys: Set<string>, shown: Set<string>) => new Set([...keys].filter((key) => shown.has(key)))

/** The leg an address names, when the stage has it. */
export function pickedLeg(legs: LegSummary[], value: string | undefined): LegSummary | undefined {
  return legs.find((leg) => String(leg.leg) === value)
}
