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

/** A main event and its parts as a page of either shows them. */
export type EventParts = {
  mainId: string
  /** The main event, once readers can open it. */
  main: CompetitionView | null
  /** Its published parts, the earliest first. */
  parts: CompetitionView[]
}

/** The id of the main event a competition belongs to: its own for a main event. */
export function mainEventOf(view: CompetitionView) {
  const parent = view.content.tournament.parentTournamentId
  return parent && parent !== view.id ? parent : view.id
}

/**
 * The family of the competition being read, from the main event and the parts the list holds. The page's own copy
 * stands in for its entry in the list, being whole. Null when the event has no part readers can open.
 */
export function eventParts(view: CompetitionView, family: readonly CompetitionView[]): EventParts | null {
  const mainId = mainEventOf(view)
  const known = new Map(family.map((item) => [item.id, item]))
  known.set(view.id, view)
  const parts = [...known.values()]
    .filter((item) => item.id !== mainId && item.content.tournament.parentTournamentId === mainId)
    .sort(
      (a, b) =>
        startOf(a).localeCompare(startOf(b)) || a.content.tournament.name.localeCompare(b.content.tournament.name),
    )
  return parts.length ? { mainId, main: known.get(mainId) ?? null, parts } : null
}

/** A part's name under its main event, or its own name where the main event is not known. */
export function partLabel(part: CompetitionView, main: CompetitionView | null) {
  return main ? partTitle(part, main) : part.content.tournament.name
}

/** A team a part sends on to its main event, with the place it earned that with. */
export type PartFeeder = { teamId: string; place: number; placeTo: number | null }

/** The teams a part, such as a wildcard, sends on to its main event, best place first. */
export function partFeeders(part: CompetitionView, main: CompetitionView): PartFeeder[] {
  return main.content.plan.entrants
    .flatMap((entrant) =>
      entrant.source?.tournamentId === part.id
        ? [{ teamId: entrant.teamId, place: entrant.source.place, placeTo: entrant.source.placeTo ?? null }]
        : [],
    )
    .sort((a, b) => a.place - b.place)
}
