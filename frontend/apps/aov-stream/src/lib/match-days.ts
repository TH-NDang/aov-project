import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import type { CompetitionMatch } from "./match-model.ts"

/** The matches of one day in a reader's zone, earliest first. */
export type MatchDay = { day: string; at: number; items: CompetitionMatch[] }

const startOf = (entry: CompetitionMatch) => Date.parse(entry.match.scheduledAt || "")

/** The day a match is played on in a zone: its start's, else the day its plan gives while its hour is not known. */
export function playDay(entry: CompetitionMatch, timeZone: string): string | null {
  const start = startOf(entry)
  if (!Number.isNaN(start)) return dayKeyInZone(start, timeZone)
  return entry.match.day || null
}

/** Every day that has matches, in the order of the calendar, each with its matches earliest first. */
export function matchDays(entries: CompetitionMatch[], timeZone: string): MatchDay[] {
  const days = new Map<string, MatchDay>()
  const dated = entries.filter((entry) => !Number.isNaN(startOf(entry))).sort((a, b) => startOf(a) - startOf(b))
  for (const entry of dated) {
    const day = dayKeyInZone(startOf(entry), timeZone)
    const known = days.get(day) ?? { day, at: startOf(entry), items: [] }
    known.items.push(entry)
    days.set(day, known)
  }
  return [...days.values()].sort((x, y) => x.day.localeCompare(y.day))
}

/**
 * The day a competition is read at now, with the days that have matches either side of it: today when there are matches
 * today, else the next day that has some, else the last day that had.
 */
export function dayAround(entries: CompetitionMatch[], timeZone: string, now = Date.now()) {
  const days = matchDays(entries, timeZone)
  const today = dayKeyInZone(now, timeZone)
  const index = days.findIndex(({ day }) => day >= today)
  const at = index < 0 ? days.length - 1 : index
  const shown = days[at]
  if (!shown) return null
  return { shown, next: days[at + 1] ?? null, previous: days[at - 1] ?? null }
}
