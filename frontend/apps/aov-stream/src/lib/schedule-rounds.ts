import type { CompetitionStage } from "@aov/community-contracts"
import { stageLegs } from "@aov/community-contracts/stage-legs"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import { bracketRoundOf, type BracketRound } from "./bracket-model.ts"
import { isElimination } from "./competition-model.ts"
import type { CompetitionMatch } from "./match-model.ts"
import { matchSteps, type StepKind } from "./standings-steps.ts"

/**
 * One box of a schedule read by rounds: a round, week or match day of a league, a round of a bracket, a day, or all
 * the matches of a stage that has no rounds to tell apart.
 */
export type RoundBox = {
  key: string
  kind: StepKind | "BRACKET" | "ALL"
  /** The number its labels or the plan give it; 0 where it has none. */
  number: number
  /** The round of the bracket it holds. */
  round: BracketRound | null
  /** The days of its matches in the reader's zone, yyyy-mm-dd, the first one first. */
  days: string[]
  /** Its matches in playing order. */
  entries: CompetitionMatch[]
}

/** A part of the schedule read by rounds: one leg of a league played in legs, or a whole stage. */
export type RoundPart = {
  /** The stage's code, followed by the leg for a leg ("GROUP.2"). */
  key: string
  stage: CompetitionStage
  /** The leg from 1, or null for a whole stage. */
  leg: number | null
  /** How many legs its stage is played in. */
  legs: number
  boxes: RoundBox[]
  /** The first and the last day of its matches, yyyy-mm-dd in the reader's zone. */
  days: string[]
}

const startOf = ({ match }: CompetitionMatch) => Date.parse(match.scheduledAt || "") || Infinity

/** In playing order: by start, then by key, so the same plan reads the same everywhere. */
const playingOrder = (x: CompetitionMatch, y: CompetitionMatch) =>
  startOf(x) - startOf(y) || x.match.key.localeCompare(y.match.key)

const daysOf = (entries: CompetitionMatch[], dayOf: (entry: CompetitionMatch) => string | null) =>
  [...new Set(entries.flatMap((entry) => dayOf(entry) ?? []))].sort()

/** The boxes of a bracket: one for each of its rounds, in the order they are played; null when it has no rounds. */
function bracketBoxes(entries: CompetitionMatch[], dayOf: (entry: CompetitionMatch) => string | null) {
  const boxes = new Map<string, RoundBox>()
  for (const entry of entries) {
    const round = bracketRoundOf(entry)
    if (!round) return null
    const key = `${round.lane}.${round.order}`
    const box = boxes.get(key) ?? { key, kind: "BRACKET", number: round.order, round, days: [], entries: [] }
    box.entries.push(entry)
    boxes.set(key, box)
  }
  return [...boxes.values()]
    .map((box) => ({ ...box, days: daysOf(box.entries, dayOf) }))
    .sort((x, y) => startOf(x.entries[0]!) - startOf(y.entries[0]!) || x.number - y.number)
}

/** The boxes of a stage, worked out from all its matches so a box keeps its place whatever a reader filters. */
function stageBoxes(
  stage: CompetitionStage,
  entries: CompetitionMatch[],
  dayOf: (entry: CompetitionMatch) => string | null,
) {
  const bracket = isElimination(stage) ? bracketBoxes(entries, dayOf) : null
  if (bracket) return bracket
  const steps = matchSteps(entries, dayOf)
  if (!steps.length)
    return [{ key: "all", kind: "ALL", number: 0, round: null, days: daysOf(entries, dayOf), entries }] as RoundBox[]
  return steps.map((step): RoundBox => ({ ...step, round: null, entries: [...step.entries].sort(playingOrder) }))
}

/**
 * The schedule of a competition read by rounds, stage after stage as its plan orders them. A round robin played in
 * legs gives one part for each leg, its rounds split by the leg each match belongs to (`stageLegs`), so the first time
 * two teams meet stays in the first leg also where the plan numbers every match round 1. Only the matches `shown`
 * holds are kept, and a box or a part left without any is left out.
 */
export function scheduleRounds(
  entries: CompetitionMatch[],
  timeZone: string,
  shown: (entry: CompetitionMatch) => boolean = () => true,
): RoundPart[] {
  const content = entries[0]?.competition.content
  if (!content) return []
  const dayOf = (entry: CompetitionMatch) => {
    const at = startOf(entry)
    return at === Infinity ? null : dayKeyInZone(at, timeZone)
  }
  const parts: RoundPart[] = []
  for (const stage of content.plan.stages) {
    const own = entries.filter((entry) => entry.match.stageCode === stage.code).sort(playingOrder)
    if (!own.length) continue
    const boxes = stageBoxes(stage, own, dayOf)
    const legs = stageLegs(stage, content.plan.matches)
    const split = stage.format === "ROUND_ROBIN" && legs.count > 1
    const keep = (leg: number | null) =>
      boxes
        .map((box) => ({
          ...box,
          entries: box.entries.filter((entry) => shown(entry) && (leg == null || legs.legOf(entry.match.key) === leg)),
        }))
        .filter((box) => box.entries.length > 0)
        .map((box) => ({ ...box, days: daysOf(box.entries, dayOf) }))
    for (const leg of split ? legs.legs.map(({ number }) => number) : [null]) {
      const kept = keep(leg)
      if (!kept.length) continue
      const days = kept.flatMap((box) => box.days).sort()
      parts.push({
        key: leg == null ? stage.code : `${stage.code}.${leg}`,
        stage,
        leg,
        legs: split ? legs.count : 1,
        boxes: kept,
        days: days.length ? [days[0]!, days.at(-1)!] : [],
      })
    }
  }
  return parts
}

/** Whether reading by rounds tells more than the days do: some part has rounds of its own to set apart. */
export const hasRounds = (parts: RoundPart[]) => parts.some((part) => part.boxes.length > 1 || part.leg != null)

/**
 * The part a reader starts on: the one holding the match on now or next, else, once everything is played, the first.
 * `upcoming` says which matches are still to come.
 */
export function openingPart(parts: RoundPart[], upcoming: (entry: CompetitionMatch) => boolean): RoundPart | null {
  return parts.find((part) => part.boxes.some((box) => box.entries.some(upcoming))) ?? parts[0] ?? null
}

/** The box of a part a reader starts on: the one with the match on now or next, else the first. */
export const openingBox = (part: RoundPart, upcoming: (entry: CompetitionMatch) => boolean) =>
  part.boxes.find((box) => box.entries.some(upcoming)) ?? part.boxes[0] ?? null
