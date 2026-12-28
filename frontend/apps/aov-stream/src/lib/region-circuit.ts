import type { CompetitionView, ReferenceName } from "@aov/community-contracts"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { competitionStatus, firstDay } from "./competition-model.ts"

/**
 * The circuit a region of entrants is named after, such as "AOG" for the teams that came through Arena of Glory: the
 * one whose short name, name or other name the region is, letter case and tone marks aside.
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
 * The seasons of a circuit as its card lists them: the next one still ahead, then those that have begun, newest first.
 * Main events only, not their qualifiers, and never the competition the reader is on.
 */
export function circuitSeasons(seasons: readonly CompetitionView[], except?: string, now = Date.now()) {
  const main = seasons
    .filter((view) => view.id !== except && !view.content.tournament.parentTournamentId)
    .map((view) => ({ view, status: competitionStatus(view.content, now), start: firstDay(view) ?? "" }))
    .filter(({ status }) => status !== "CANCELLED")
  const begun = main.filter(({ status }) => status === "ONGOING" || status === "FINISHED")
  const ahead = main.filter((season) => !begun.includes(season))
  return [
    ...ahead.sort((a, b) => (a.start || "9").localeCompare(b.start || "9")).slice(0, 1),
    ...begun.sort((a, b) => b.start.localeCompare(a.start)),
  ]
}
