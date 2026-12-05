import type { CompetitionView, ReferenceName } from "@aov/community-contracts"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { competitionStatus } from "./competition-model.ts"

/**
 * The circuit a region of entrants is named after, such as "AOG" for the teams that came through Đấu Trường Danh
 * Vọng: the one whose short name, name or other name the region is, letter case and tone marks aside.
 */
export function circuitOfRegion(names: readonly ReferenceName[] | undefined, region: string) {
  const key = foldSearchText(region.trim())
  if (!key || !names) return undefined
  return names.find(
    ({ kind, name, shortName, aliases }) =>
      kind === "CIRCUIT" && [shortName, name, ...(aliases ?? [])].some((word) => word && foldSearchText(word) === key),
  )
}

/**
 * The newest season of a circuit that has begun, else the one that comes first: its main events only, not their
 * qualifiers, and never the competition the reader is on.
 */
export function latestSeason(seasons: readonly CompetitionView[], except?: string, now = Date.now()) {
  const main = seasons.filter((view) => view.id !== except && !view.content.tournament.parentTournamentId)
  const startOf = (view: CompetitionView) => view.content.tournament.startsOn ?? ""
  const begun = main.filter((view) => {
    const status = competitionStatus(view.content, now)
    return status === "ONGOING" || status === "FINISHED"
  })
  if (begun.length) return [...begun].sort((a, b) => startOf(b).localeCompare(startOf(a)))[0]
  return [...main].sort((a, b) => (startOf(a) || "9").localeCompare(startOf(b) || "9"))[0]
}
