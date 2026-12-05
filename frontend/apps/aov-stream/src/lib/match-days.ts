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

/** Minutes a zone's wall clock runs ahead of UTC at a moment, such as 420 for Vietnam. */
function zoneOffset(at: number, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(at)
      .map(({ type, value }) => [type, Number(value)]),
  )
  return Math.round((Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!) - at) / 60_000)
}

/**
 * The moment a wall clock in `timeZone` shows `clock` ("12:00") on a calendar day: a day without a time is placed by
 * it among matches that have one, and written as a day in that zone.
 */
export function dayMoment(day: string, timeZone: string, clock = "12:00") {
  const wall = Date.parse(`${day}T${clock}:00Z`)
  if (Number.isNaN(wall)) return Number.NaN
  try {
    return wall - zoneOffset(wall, timeZone) * 60_000
  } catch {
    return wall
  }
}

/**
 * Every day that has matches, in the order of the calendar, each with its matches earliest first. A match with a day
 * but no hour yet, such as one of a Swiss round not paired yet, counts on the day its plan gives, the same in every
 * zone, after that day's matches that have an hour; a day of such matches alone is placed at its noon.
 */
export function matchDays(entries: CompetitionMatch[], timeZone: string): MatchDay[] {
  const days = new Map<string, MatchDay>()
  const dated = entries.filter((entry) => !Number.isNaN(startOf(entry))).sort((a, b) => startOf(a) - startOf(b))
  const dayOnly = entries.filter(
    (entry) => Number.isNaN(startOf(entry)) && !Number.isNaN(dayMoment(entry.match.day ?? "", timeZone)),
  )
  for (const entry of [...dated, ...dayOnly]) {
    const day = playDay(entry, timeZone)!
    const start = startOf(entry)
    const known = days.get(day) ?? { day, at: Number.isNaN(start) ? dayMoment(day, timeZone) : start, items: [] }
    known.items.push(entry)
    days.set(day, known)
  }
  return [...days.values()].sort((x, y) => x.day.localeCompare(y.day))
}

/** The start of the first match of a day that has its hour; null while none of them has one. */
export function dayStart(day: MatchDay): number | null {
  const starts = day.items.map(startOf).filter((start) => !Number.isNaN(start))
  return starts.length ? Math.min(...starts) : null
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
