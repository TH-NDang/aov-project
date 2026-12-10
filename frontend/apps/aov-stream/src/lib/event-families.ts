import type { CompetitionView } from "@aov/community-contracts"
import { byRecency } from "./competition-model.ts"
import { partName } from "./season-name.ts"

/** A main event with the parts of it that are in the same list: its qualifiers, wildcard or show matches. */
export type EventFamily<T> = { head: T; parts: T[] }

const startOf = (view: CompetitionView) => view.content.tournament.startsOn || view.content.tournament.endsOn || "9999"

/** The main event a competition is a part of, when that event is among `ids`; null for a main event. */
function mainEventIn(view: CompetitionView, ids: ReadonlySet<string>) {
  const parent = view.content.tournament.parentTournamentId
  return parent && parent !== view.id && ids.has(parent) ? parent : null
}

/**
 * The items of a list by main event, the newest event first: a part whose main event is in the list goes with it, in
 * playing order; a part whose main event is not in the list stands on its own, as a team out in a wildcard never
 * played the event itself.
 */
export function eventFamilies<T>(items: readonly T[], viewOf: (item: T) => CompetitionView): EventFamily<T>[] {
  const ids = new Set(items.map((item) => viewOf(item).id))
  const parts = new Map<string, T[]>()
  const heads: T[] = []
  for (const item of items) {
    const main = mainEventIn(viewOf(item), ids)
    if (main) parts.set(main, [...(parts.get(main) ?? []), item])
    else heads.push(item)
  }
  return heads
    .sort((a, b) => byRecency(viewOf(a), viewOf(b)))
    .map((head) => ({
      head,
      parts: (parts.get(viewOf(head).id) ?? []).sort((a, b) => startOf(viewOf(a)).localeCompare(startOf(viewOf(b)))),
    }))
}

/**
 * How many events a list of `total` competitions holds once parts count with their main event. Only the `loaded` part
 * of the list is known, so a part whose main event is still to load counts as one of its own until it does.
 */
export function eventCount(total: number, loaded: readonly CompetitionView[]) {
  const ids = new Set(loaded.map((view) => view.id))
  return total - loaded.filter((view) => mainEventIn(view, ids)).length
}

/** A part's name under its main event, such as "Wildcard" under "Arena of Valor Premier League 2026". */
export function partTitle(part: CompetitionView, main: CompetitionView) {
  const { tournament, circuit, plan } = main.content
  const year = tournament.year || Number(tournament.startsOn?.slice(0, 4)) || 0
  return partName(part.content.tournament.name, tournament.name, circuit?.name || plan.circuit || null, year)
}
