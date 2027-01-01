import type { CompetitionScene, CompetitionView, SceneTeam } from "@aov/community-contracts"
import {
  knownTeams,
  landsAt,
  mapYears,
  momentOf,
  playingAt,
  teamFeats,
  type MapTeam,
  type LandCode,
} from "./team-influence.ts"
import { planLand, type LandPlan } from "./land-plan.ts"

/**
 * Where the roster a team went to its newest competition with is read: what the scene tells of a team that plays now, or
 * the whole of a competition gone by.
 */
export type RosterPlace = { view: CompetitionView; team: SceneTeam | null }

/** The map of every year, each worked out when it is first asked for. */
export type PlanBook = {
  years: number[]
  /** The year that is not over, whose map is the one of now. */
  last: number
  teams: (year: number) => ReadonlyMap<LandCode, MapTeam[]>
  plan: (year: number, code: LandCode) => LandPlan
  /** Null where no competition of that time is known to list the team. */
  rosterOf: (team: MapTeam, year: number) => RosterPlace | null
}

/**
 * A year is divided from the year after it, back from now, so a team keeps its place through the years and the map of a
 * year is the same whichever year was looked at before.
 */
export function planBook(views: readonly CompetitionView[], scene: CompetitionScene, now: number): PlanBook {
  const feats = teamFeats(views, now)
  const known = knownTeams(views, scene)
  const current = new Map(scene.teams.map((team) => [team.id, team]))
  const years = mapYears(feats, now)
  const last = years.at(-1)!
  const lands = new Map<number, Map<LandCode, MapTeam[]>>()
  const plans = new Map<string, LandPlan>()
  const teams = (year: number) => {
    const found = lands.get(year)
    if (found) return found
    const at = momentOf(year, now)
    const own = landsAt(feats, known, year === last ? new Set(current.keys()) : playingAt(feats, at), at)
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
  const rosterOf = ({ id, feats }: MapTeam, year: number): RosterPlace | null => {
    if (year === last) {
      const team = current.get(id)
      const view = team?.players.length ? views.find((view) => view.id === team.rosterOf) : undefined
      return team && view ? { view, team } : null
    }
    // The lists hold no roster of a year gone by, nor who else played then: the newest place that counts tells where to look.
    const newest = feats.map(({ feat }) => feat).sort((a, b) => b.endedAt - a.endedAt)[0]
    return newest ? { view: newest.view, team: null } : null
  }
  return { years, last, teams, plan, rosterOf }
}

let kept: { views: readonly CompetitionView[]; scene: CompetitionScene; now: number; book: PlanBook } | null = null

/** The book of what was read last, so that a map drawn on one page is ready on the next. */
export function keptBook(views: readonly CompetitionView[], scene: CompetitionScene, now: number): PlanBook {
  if (kept?.views !== views || kept.scene !== scene || kept.now !== now)
    kept = { views, scene, now, book: planBook(views, scene, now) }
  return kept.book
}
