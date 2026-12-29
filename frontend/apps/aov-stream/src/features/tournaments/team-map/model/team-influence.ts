import type { CompetitionScene, CompetitionView, SceneTeam } from "@aov/community-contracts"
import { regionOfCountry } from "@aov/community-contracts/qualification"
import { competitionStatus } from "../../../../lib/competition-model.ts"
import { listedShortNames } from "../../../../lib/participant-model.ts"
import { finishPlaces } from "../../../../lib/podium.ts"

/** The countries whose land is divided among their teams on the team map, the four main regions of the scene. */
export const LAND_CODES = ["VN", "TH", "TW", "ID"] as const
export type LandCode = (typeof LAND_CODES)[number]
export const isLandCode = (code: string | null | undefined): code is LandCode =>
  (LAND_CODES as readonly (string | null | undefined)[]).includes(code)

/** What the first place is worth in a tournament of each tier; a tournament of the lowest tier moves no border. */
const TIER_POINTS: Record<string, number> = { S: 150, A: 60, B: 25, C: 10 }
/** The part of it for the first place, the second, the third and the fourth. */
const PLACE_PARTS = [1, 0.5, 0.3, 0.2]
/** A place is worth half as much after eight months, so this season weighs more than the last, and nothing after three years. */
const YEAR = 365.25 * 24 * 60 * 60 * 1000
const HALF = YEAR * (8 / 12)
const KEPT = 3 * YEAR
/**
 * The points that fill a country: a first division just played gives as many. A country with fewer keeps land that no
 * team has won, so one small title does not make a whole country its own.
 */
const FULL = 120
/** The least part of its country a team has, so that its logo can be seen, and the most these parts take together. */
const LEAST_SHARE = 0.012
const LEAST_TOGETHER = 0.25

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
  /** Its short name, told apart from the others of its country. */
  short: string
  /** The code of the team's page. */
  code?: string | null
  land: LandCode
  influence: number
  /** The part of its country it holds, from 0 to 1. */
  share: number
  rank: number
  /** The places that count, those worth most now first. */
  feats: { feat: Feat; worth: number }[]
  /** How many titles it won too long ago to count: why a team with more of them may stand behind one with fewer. */
  oldTitles: number
}

/**
 * What each place of a team gives of its land, in whole hundredths of its country that add up to `whole`, the team's own
 * part as its card shows it. The parts cut off most are the ones rounded up.
 */
export function landParts({ feats, influence }: MapTeam, whole: number): number[] {
  const parts = feats.map(({ worth }) => (whole * worth) / influence)
  const left = whole - parts.reduce((sum, part) => sum + Math.floor(part), 0)
  const raised = parts
    .map((part, index) => ({ index, cut: part % 1 }))
    .sort((a, b) => b.cut - a.cut)
    .slice(0, left)
  return parts.map((part, at) => Math.floor(part) + (raised.some(({ index }) => index === at) ? 1 : 0))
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
  const age = at - endedAt
  return age < 0 || age > KEPT ? 0 : points * 0.5 ** (age / HALF)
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
 * The teams of each divided country at a moment, the most influential first, with the part of the country each holds;
 * the parts of a country with few points leave some of it to nobody.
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
    const own: MapTeam = {
      ...{ id, code, name, shortName, short: shortName || name, logoUrl, logoDarkUrl, land },
      influence: counted.reduce((sum, { worth }) => sum + worth, 0),
      share: 0,
      rank: 0,
      feats: counted,
      oldTitles: (won.get(id) ?? []).filter(({ place, endedAt }) => place === "1" && at - endedAt > KEPT).length,
    }
    lands.set(land, [...(lands.get(land) ?? []), own])
  }
  for (const [land, rows] of lands) {
    const total = rows.reduce((sum, { influence }) => sum + influence, 0)
    const least = Math.min(LEAST_SHARE, LEAST_TOGETHER / rows.length)
    const asked = rows.map(({ influence }) => Math.max(least, influence / Math.max(FULL, total)))
    const whole = Math.max(
      1,
      asked.reduce((sum, share) => sum + share, 0),
    )
    const shorts = listedShortNames(rows)
    const ranked = rows
      .map((row, index) => ({ ...row, short: shorts.get(row.id)!, share: asked[index]! / whole }))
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
