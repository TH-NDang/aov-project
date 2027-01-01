import type { CompetitionView } from "@aov/community-contracts"
import { everyWording } from "./event-words.ts"

/** A season's name without the circuit it belongs to, for lists already grouped under that circuit. */
export function seasonName(name: string, circuit?: string | null) {
  if (!circuit || !name.toLowerCase().startsWith(circuit.toLowerCase())) return name
  const rest = name.slice(circuit.length).replace(/^[\s\-–—:·]+/, "")
  return rest || name
}

/** A part's name under the season it belongs to: without the season's name, or else without the circuit's and the year. */
export function partName(part: string, season: string, circuit: string | null, year: number) {
  const short = seasonName(part, season)
  return short === part ? seasonOfYear(seasonName(part, circuit), year) || part : short
}

/** A season's name on a page of one year, which then needs no year of its own. */
export function seasonOfYear(name: string, year: number) {
  return name
    .replace(new RegExp(`\\b${year}\\b`), "")
    .replace(/^[\s\-–—:·]+|[\s\-–—:·]+$/g, "")
    .replace(/\s{2,}/g, " ")
}

/**
 * A season in a table of its circuit and its year: what is left of its name without either, nor a sponsor ahead of
 * them. The Vietnamese word for a season goes too when the season has a name rather than a number.
 */
export function seasonInYear(name: string, circuit: string, year: number) {
  const at = circuit ? name.toLowerCase().indexOf(circuit.toLowerCase()) : -1
  return seasonOfYear(at < 0 ? name : name.slice(at + circuit.length), year).replace(/^Mùa (?!\d)/, "")
}

/** The same where nothing around it names the year: "Winter 2026", or the year alone. */
export const seasonAndYear = (name: string, circuit: string, year: number) =>
  [seasonInYear(name, circuit, year), year].filter(Boolean).join(" ")

/** A competition's name in short, such as "AIC 2026": its circuit's short name and the season. */
export const shortCompetitionName = ({
  content: { tournament, circuit },
}: {
  content: Pick<CompetitionView["content"], "tournament" | "circuit">
}) => circuitShortName(tournament.name, circuit)

/** Every way a search may name a competition: whole and short, as published and in the words of each language. */
export const competitionNames = (view: CompetitionView) => [
  ...everyWording(view.content.tournament.name),
  ...everyWording(shortCompetitionName(view)),
]

/**
 * A competition's name in short, from its circuit's short name and the season ("AIC 2026 Wildcard"). A name
 * without a season is the short name alone; one that does not start with its circuit's stays whole. The circuit may be
 * named in English and its season in Vietnamese, or the other way round.
 */
export function circuitShortName(
  name: string,
  circuit: { name: string; shortName?: string | null } | null | undefined,
) {
  if (!circuit?.shortName) return name
  const called = everyWording(circuit.name)
  if (called.some((words) => words.toLowerCase() === name.toLowerCase())) return circuit.shortName
  const season = called.map((words) => seasonName(name, words)).find((rest) => rest !== name)
  if (!season) return name
  return `${circuit.shortName} ${season.replace(/\s+[-–—]\s+/g, " ")}`
}

/** The circuit a competition's name starts with, the longest where several do: "RoV Pro League" for its 2026 Winter. */
export function circuitNamed<T extends { name: string }>(name: string, circuits: T[]) {
  return circuits
    .filter((circuit) => seasonName(name, circuit.name) !== name)
    .sort((a, b) => b.name.length - a.name.length)[0]
}
