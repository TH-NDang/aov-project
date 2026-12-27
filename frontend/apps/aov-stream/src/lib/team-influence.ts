import type { CompetitionScene, CompetitionView, SceneTeam } from "@aov/community-contracts"
import { regionOfCountry } from "@aov/community-contracts/qualification"
import { competitionStatus } from "./competition-model.ts"
import { finishPlaces } from "./podium.ts"

/** The countries whose land is divided among their teams on the team map, the four main regions of the scene. */
export const LAND_CODES = ["VN", "TH", "TW", "ID"] as const
export type LandCode = (typeof LAND_CODES)[number]
export const isLandCode = (code: string | null | undefined): code is LandCode =>
  (LAND_CODES as readonly (string | null | undefined)[]).includes(code)

/** What a place is worth in a tournament of each tier; a tournament of the lowest tier moves no border. */
const TIER_POINTS: Record<string, number> = { S: 100, A: 60, B: 25, C: 10 }
/** The part of it for the first place, the second, the third and the fourth. */
const PLACE_PARTS = [1, 0.6, 0.4, 0.3]
/** A place is worth half as much after a year, and nothing after three. */
const YEAR = 365.25 * 24 * 60 * 60 * 1000
const YEARS_KEPT = 3
/** The least part of its country a team has, so that its logo can be seen. */
const LEAST_SHARE = 0.012

/** National sides and the guest places of a country play for no club, so they own no land. */
const NATIONAL_SIDES =
  /^(?:team-)?(?:vietnam|thailand|chinese-taipei|taiwan|indonesia|korea|south-korea|china|malaysia|singapore|philippines|japan|india|europe|north-america)(?:-wildcard)?$/

/** A place a team took that counts towards its land. */
export type Feat = {
  teamId: string
  view: CompetitionView
  /** As the final table writes it, such as "3–4". */
  place: string
  endedAt: number
  /** Its worth on the day it was won. */
  points: number
}

export type MapTeam = Pick<SceneTeam, "name" | "shortName" | "logoUrl" | "logoDarkUrl"> & {
  id: string
  /** The code of the team's page. */
  code?: string | null
  land: LandCode
  influence: number
  /** The part of its country it holds, from 0 to 1. */
  share: number
  rank: number
  /** The places that count, those worth most now first. */
  feats: { feat: Feat; worth: number }[]
}

/** The worth of a place, one shared by several teams being worth the middle of the places it spans. */
function placePart(place: string) {
  const [first, last = first] = (place.match(/\d+/g) ?? []).map(Number)
  if (!first || first > PLACE_PARTS.length) return 0
  const parts = PLACE_PARTS.slice(first - 1, Math.max(first, last!))
  return parts.reduce((sum, part) => sum + part, 0) / parts.length
}

/** Every place that counts, of the finished leagues and cups; qualifiers and show matches do not. */
export function teamFeats(views: readonly CompetitionView[], now: number): Feat[] {
  return views.flatMap((view) => {
    const { competitionType, tier, endsOn } = view.content.tournament
    const worth = TIER_POINTS[tier ?? ""] ?? 0
    const endedAt = Date.parse(endsOn ?? "")
    if (!worth || !endedAt || (competitionType !== "LEAGUE" && competitionType !== "CUP")) return []
    if (competitionStatus(view.content, now) !== "FINISHED") return []
    return [...finishPlaces(view)].flatMap(([teamId, place]) => {
      const points = worth * placePart(place)
      return points ? [{ teamId, view, place, endedAt, points }] : []
    })
  })
}

/** What a place is still worth at a moment. */
export function worthAt({ endedAt, points }: Feat, at: number) {
  const age = (at - endedAt) / YEAR
  return age < 0 || age > YEARS_KEPT ? 0 : points * 0.5 ** age
}

type KnownTeam = Pick<SceneTeam, "name" | "shortName" | "logoUrl" | "logoDarkUrl" | "country" | "region"> & {
  code?: string | null
}

/** The teams the competitions name, each as the newest one that knows a detail tells it. */
export function knownTeams(views: readonly CompetitionView[], scene?: CompetitionScene): Map<string, KnownTeam> {
  const teams = new Map<string, KnownTeam>()
  const learn = (id: string, team: KnownTeam) => {
    const known = teams.get(id)
    teams.set(id, {
      ...team,
      code: team.code || known?.code,
      country: team.country || known?.country,
      region: team.region || known?.region,
      logoUrl: team.logoUrl || known?.logoUrl,
      logoDarkUrl: team.logoUrl ? team.logoDarkUrl : team.logoDarkUrl || known?.logoDarkUrl,
    })
  }
  const dayOf = ({ content: { tournament } }: CompetitionView) => tournament.endsOn || tournament.startsOn || ""
  for (const view of [...views].sort((a, b) => dayOf(a).localeCompare(dayOf(b))))
    for (const [id, team] of Object.entries(view.content.teams)) learn(id, team)
  for (const team of scene?.teams ?? []) learn(team.id, team)
  return teams
}

/**
 * The teams of each divided country at a moment, the most influential first, with the part of the country each holds.
 * `playing` are the teams that own land then: those of the scene now, or for a year gone by those that took a place in
 * the twelve months before (`playingAt`).
 */
export function landsAt(
  feats: readonly Feat[],
  teams: ReadonlyMap<string, KnownTeam>,
  playing: ReadonlySet<string>,
  at: number,
): Map<LandCode, MapTeam[]> {
  const won = new Map<string, Feat[]>()
  for (const feat of feats) won.set(feat.teamId, [...(won.get(feat.teamId) ?? []), feat])
  const lands = new Map<LandCode, MapTeam[]>()
  for (const id of playing) {
    const team = teams.get(id)
    const land = team && (regionOfCountry(team.country) ?? team.region)
    if (!team || !isLandCode(land) || NATIONAL_SIDES.test(team.code ?? "")) continue
    const counted = (won.get(id) ?? [])
      .map((feat) => ({ feat, worth: worthAt(feat, at) }))
      .filter(({ worth }) => worth > 0)
      .sort((a, b) => b.worth - a.worth)
    const { code, name, shortName, logoUrl, logoDarkUrl } = team
    const influence = counted.reduce((sum, { worth }) => sum + worth, 0)
    const own = { id, code, name, shortName, logoUrl, logoDarkUrl, land, influence, share: 0, rank: 0, feats: counted }
    lands.set(land, [...(lands.get(land) ?? []), own])
  }
  for (const [land, rows] of lands) {
    const total = rows.reduce((sum, { influence }) => sum + influence, 0)
    const asked = rows.map(({ influence }) => Math.max(LEAST_SHARE, total ? influence / total : 1 / rows.length))
    const whole = asked.reduce((sum, share) => sum + share, 0)
    const ranked = rows
      .map((row, index) => ({ ...row, share: asked[index]! / whole }))
      .sort((a, b) => b.influence - a.influence || a.name.localeCompare(b.name))
      .map((row, index) => ({ ...row, rank: index + 1 }))
    lands.set(land, ranked)
  }
  return lands
}

/** The teams that took a place in the twelve months before a moment. */
export const playingAt = (feats: readonly Feat[], at: number) =>
  new Set(feats.filter(({ endedAt }) => endedAt <= at && at - endedAt <= YEAR).map(({ teamId }) => teamId))

/** The end of a year, or now for the year that is not over. */
export const momentOf = (year: number, now: number) => Math.min(now, Date.UTC(year + 1, 0, 1) - 1)

/** The years the map can show, from the first with a place that counts to this one. */
export function mapYears(feats: readonly Feat[], now: number): number[] {
  const last = new Date(now).getUTCFullYear()
  const first = Math.min(last, ...feats.map(({ endedAt }) => new Date(endedAt).getUTCFullYear()))
  return Array.from({ length: last - first + 1 }, (_, index) => first + index)
}
