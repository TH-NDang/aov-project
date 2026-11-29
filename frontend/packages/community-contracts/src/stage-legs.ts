import type { CompetitionSlot, CompetitionStage, PlannedMatch } from "./competition"
import type { TitleText } from "./match-titles"

/** One leg of a round robin: its number from 1 and its matches in playing order. */
export type StageLeg = { number: number; matchKeys: string[] }

/** How a round robin splits into legs. `count` is at least the stage's `legs`, and 1 for any other stage. */
export type StageLegs = {
  count: number
  legs: StageLeg[]
  /** The leg of a match of the stage by its key; undefined for a match of another stage. */
  legOf: (matchKey: string) => number | undefined
}

type LegMatch = Pick<PlannedMatch, "key" | "stageCode" | "round" | "scheduledAt" | "a" | "b" | "title">

/** Who plays one side, the same for every match of the pair; null while the side is not a team. */
const sideOf = (slot: CompetitionSlot) => (slot.type === "TEAM" && slot.teamId ? slot.teamId : null)

/** The order matches are played in: by round, then by start, then by key, so a plan reads the same everywhere. */
const playingOrder = (x: LegMatch, y: LegMatch) =>
  x.round - y.round ||
  (Date.parse(x.scheduledAt || "") || Infinity) - (Date.parse(y.scheduledAt || "") || Infinity) ||
  x.key.localeCompare(y.key)

/**
 * The legs of a round-robin stage. A match whose title names its leg is in that leg. Any other match is in the leg of
 * the meeting it is between its two teams, counted in playing order: the first time two teams meet is the first leg.
 * Imported plans have no titles and number every match round 1, so the meetings are what tells the legs apart there.
 * A stage whose teams meet more often than its `legs` says is read with as many legs as they meet, because the plan
 * then records one leg too few. Another format has a single leg.
 */
export function stageLegs(stage: Pick<CompetitionStage, "code" | "format" | "legs">, matches: LegMatch[]): StageLegs {
  const own = matches.filter((match) => match.stageCode === stage.code).sort(playingOrder)
  const leg = new Map<string, number>()
  if (stage.format !== "ROUND_ROBIN") {
    own.forEach((match) => leg.set(match.key, 1))
  } else {
    const meetings = new Map<string, number>()
    for (const match of own) {
      const a = sideOf(match.a)
      const b = sideOf(match.b)
      const pair = a && b ? [a, b].sort().join(":") : null
      const met = pair ? (meetings.get(pair) ?? 0) + 1 : 1
      if (pair) meetings.set(pair, met)
      leg.set(match.key, match.title?.leg ?? met)
    }
  }
  const count = Math.max(stage.format === "ROUND_ROBIN" ? stage.legs || 1 : 1, ...leg.values())
  const legs = Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    matchKeys: own.filter((match) => leg.get(match.key) === index + 1).map((match) => match.key),
  }))
  return { count, legs, legOf: (matchKey) => leg.get(matchKey) }
}

/**
 * The name of a leg in the reader's language. Two legs are the first and the return leg, as Vietnamese leagues call
 * them; more legs are numbered.
 */
export function legName(number: number, count: number, text: TitleText): string {
  if (count === 2 && number === 1) return text("Lượt đi", "First leg")
  if (count === 2 && number === 2) return text("Lượt về", "Second leg")
  return text(`Lượt ${number}`, `Leg ${number}`)
}
