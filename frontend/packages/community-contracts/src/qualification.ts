import type {
  CompetitionBerth,
  CompetitionEntrant,
  QualificationCompetition,
  QualificationLinks,
  QualificationOnward,
} from "./competition.ts"
import type { TeamContent } from "./index"

/**
 * The regions whose domestic leagues send teams to international events (ADR-051). TW is the league of Taiwan, Hong
 * Kong and Macao, MSP that of Malaysia, Singapore and the Philippines, SAS South Asia.
 */
export const COMPETITIVE_REGIONS = [
  "VN",
  "TH",
  "TW",
  "ID",
  "MSP",
  "JP",
  "KR",
  "CN",
  "SAS",
  "EU",
  "NA",
  "LATAM",
  "TR",
  "MENA",
] as const
export type CompetitiveRegion = (typeof COMPETITIVE_REGIONS)[number]

const COUNTRY_REGIONS: Record<string, CompetitiveRegion> = {
  HK: "TW",
  MO: "TW",
  "TW/HK/MO": "TW",
  MY: "MSP",
  SG: "MSP",
  PH: "MSP",
  IN: "SAS",
  BD: "SAS",
  PK: "SAS",
  LK: "SAS",
  NP: "SAS",
  US: "NA",
  CA: "NA",
  BR: "LATAM",
  MX: "LATAM",
  AR: "LATAM",
  CL: "LATAM",
  PE: "LATAM",
  CO: "LATAM",
}

/** The region a country or region code belongs to, as the backend reads a circuit page's country. */
export function regionOfCountry(code: string | null | undefined): CompetitiveRegion | null {
  const key = code?.trim().toUpperCase()
  if (!key) return null
  if (key in COUNTRY_REGIONS) return COUNTRY_REGIONS[key]
  return (COMPETITIVE_REGIONS as readonly string[]).includes(key) ? (key as CompetitiveRegion) : null
}

/** A place as standings write it in English: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st. */
export function ordinalPlace(place: number) {
  const tens = place % 100
  const suffix =
    tens >= 11 && tens <= 13 ? "th" : place % 10 === 1 ? "st" : place % 10 === 2 ? "nd" : place % 10 === 3 ? "rd" : "th"
  return `${place}${suffix}`
}

/** A place or a range of places as ordinals, such as "1st" or "5th–6th". */
export function placeOrdinals(place: number, placeTo?: number | null) {
  return placeTo && placeTo !== place ? `${ordinalPlace(place)}–${ordinalPlace(placeTo)}` : ordinalPlace(place)
}

/** The last place a berth or a source covers. */
export function lastPlace(range: { place: number; placeTo?: number | null }) {
  return range.placeTo ?? range.place
}

/** Whether a berth takes the team that finished in `place`. */
export function berthTakes(berth: CompetitionBerth, place: number) {
  return berth.place <= place && place <= lastPlace(berth)
}

/** Where a finishing place of a competition goes on: each later competition and the berth of it that takes the place. */
export function onwardFromPlace(links: QualificationLinks | null | undefined, place: number) {
  const found: { onward: QualificationOnward; berth: CompetitionBerth }[] = []
  for (const onward of links?.onward ?? []) {
    const berth = onward.berths.find((candidate) => berthTakes(candidate, place))
    if (berth) found.push({ onward, berth })
  }
  return found
}

/** The later competitions that took this team from the competition's places, with the place it came with. */
export function onwardOfTeam(links: QualificationLinks | null | undefined, teamId: string) {
  return (links?.onward ?? []).flatMap((onward) =>
    onward.teams.filter((seat) => seat.teamId === teamId).map((seat) => ({ onward, seat })),
  )
}

/** The competition an entrant came through, when the plan names one the read could find. */
export function entrantSource(
  entrant: CompetitionEntrant,
  links: QualificationLinks | null | undefined,
): QualificationCompetition | null {
  return entrant.source ? (links?.sources[entrant.source.tournamentId] ?? null) : null
}

/**
 * The region an entrant represents: the region of the domestic league it came through, or the team's own region when
 * it came through an international round such as a Wildcard, or names no source.
 */
export function representedRegion(
  entrant: CompetitionEntrant,
  team: Pick<TeamContent, "region"> | null | undefined,
  links: QualificationLinks | null | undefined,
): CompetitiveRegion | null {
  return entrantSource(entrant, links)?.circuit?.region ?? team?.region ?? null
}
