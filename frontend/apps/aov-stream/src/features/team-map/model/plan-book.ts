import type { CompetitionScene, CompetitionView } from "@aov/community-contracts"
import {
  knownTeams,
  landsAt,
  mapYears,
  momentOf,
  playingAt,
  teamFeats,
  type MapTeam,
  type LandCode,
} from "../../../lib/team-influence.ts"
import { planLand, type LandPlan } from "./land-plan.ts"

/** The map of every year, each worked out when it is first asked for. */
export type PlanBook = {
  years: number[]
  /** The year that is not over, whose map is the one of now. */
  last: number
  teams: (year: number) => ReadonlyMap<LandCode, MapTeam[]>
  plan: (year: number, code: LandCode) => LandPlan
}

/**
 * A year is divided from the year after it, back from now, so a team keeps its place through the years and the map of a
 * year is the same whichever year was looked at before.
 */
export function planBook(views: readonly CompetitionView[], scene: CompetitionScene, now: number): PlanBook {
  const feats = teamFeats(views, now)
  const known = knownTeams(views, scene)
  const current = new Set(scene.teams.map(({ id }) => id))
  const years = mapYears(feats, now)
  const last = years.at(-1)!
  const lands = new Map<number, Map<LandCode, MapTeam[]>>()
  const plans = new Map<string, LandPlan>()
  const teams = (year: number) => {
    const found = lands.get(year)
    if (found) return found
    const at = momentOf(year, now)
    const own = landsAt(feats, known, year === last ? current : playingAt(feats, at), at)
    lands.set(year, own)
    return own
  }
  const plan = (year: number, code: LandCode): LandPlan => {
    const key = `${year} ${code}`
    const found = plans.get(key)
    if (found) return found
    const own = planLand(code, teams(year).get(code) ?? [], year < last ? plan(year + 1, code) : undefined)
    plans.set(key, own)
    return own
  }
  return { years, last, teams, plan }
}
