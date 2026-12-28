import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { eventSpan } from "@aov/community-contracts/event-dates"
import { statusConflict } from "./tournament-status"

type Entry = DocumentView<TournamentContent>

const ACTIVE = ["ONGOING", "UPCOMING", "ANNOUNCED"]

/**
 * What is on, then what starts next, soonest first, then what is announced, by the month it is due in. A tournament whose dates
 * contradict its status is none of these.
 */
export function activeTournaments(entries: readonly Entry[], now = new Date()) {
  const rank = (entry: Entry) => ACTIVE.indexOf(entry.content.status ?? "")
  const start = (entry: Entry) => eventSpan(entry.content)?.from ?? "9999"
  return entries
    .filter((entry) => rank(entry) >= 0 && !statusConflict(entry.content, now))
    .sort((a, b) => rank(a) - rank(b) || start(a).localeCompare(start(b)) || a.id.localeCompare(b.id))
}

/** Tournaments whose status their own dates contradict, the latest first: each waits for an editor to set it right. */
export function contradictedTournaments(entries: readonly Entry[], now = new Date()) {
  const end = (entry: Entry) => entry.content.endsOn ?? entry.content.startsOn ?? ""
  return entries
    .filter((entry) => statusConflict(entry.content, now))
    .sort((a, b) => end(b).localeCompare(end(a)) || a.id.localeCompare(b.id))
}
