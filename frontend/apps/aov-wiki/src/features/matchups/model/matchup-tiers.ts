import type { HeroTier } from "@aov/ui/lib/hero-tier"
import type { HeroPosition } from "../../../lib/hero-classifications"
import type { TierStep } from "./matchup-file"
import type { LaneStanding, MatchupHero, MatchupModel, MatchupSource } from "./matchup-model"

/** The lanes in the order of the game's map, as every table of the page has them. */
export const LANES: readonly HeroPosition[] = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"]

const STEPS_IN_TIER = 3
export const TIER_STEPS = 5 * STEPS_IN_TIER

/** A step as readers write it: its tier, and whether it leans up or down. */
export const tierOf = (step: TierStep) => ({
  tier: Math.floor(step / STEPS_IN_TIER) as HeroTier,
  sign: (["+", undefined, "−"] as const)[step % STEPS_IN_TIER],
})

export const stepName = (step: TierStep) => {
  const { tier, sign = "" } = tierOf(step)
  return `T${tier}${sign}`
}

/** The step a source gives a lane; -1 where it says nothing. */
export const stepOf = (standing: LaneStanding, source: MatchupSource): TierStep =>
  source === "all" ? standing.step : standing[source]

/** Whether the patches since the players' list have moved the hero in it. */
export const hasMoved = ({ players, playersListed }: LaneStanding) => playersListed >= 0 && players !== playersListed

export interface PlacedHero {
  hero: MatchupHero
  standing: LaneStanding
}

/** Higher first: by the source's step, and within one by the score of all of them. */
const bySource = (source: MatchupSource) => (a: PlacedHero, b: PlacedHero) =>
  (source === "all" ? 0 : stepOf(a.standing, source) - stepOf(b.standing, source)) ||
  b.standing.score - a.standing.score

/** The heroes of one lane by one source; without a lane every hero once, where it stands highest. */
export function placedHeroes(model: MatchupModel, source: MatchupSource, lane?: HeroPosition | null): PlacedHero[] {
  const order = bySource(source)
  return [...model.heroes.values()]
    .flatMap((hero) => {
      const places = hero.lanes
        .filter((standing) => stepOf(standing, source) >= 0 && (!lane || standing.lane === lane))
        .map((standing) => ({ hero, standing }))
      return places.sort(order).slice(0, 1)
    })
    .sort(order)
}

export interface TierLine {
  step: TierStep
  /** The first line of its tier. */
  leads: boolean
  /** The heroes of the step, a list for each column. */
  columns: PlacedHero[][]
}

/** The ranking as lines of one step each, without the steps nobody stands on. */
export function tierLines(columns: readonly PlacedHero[][], source: MatchupSource): TierLine[] {
  const lines: TierLine[] = []
  for (let step = 0; step < TIER_STEPS; step++) {
    const placed = columns.map((column) => column.filter(({ standing }) => stepOf(standing, source) === step))
    if (!placed.some((column) => column.length)) continue
    const last = lines.at(-1)
    lines.push({ step, leads: !last || tierOf(last.step).tier !== tierOf(step).tier, columns: placed })
  }
  return lines
}
