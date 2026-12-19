import type { CompetitionVenue, CompetitionView } from "@aov/community-contracts"
import { playDay } from "./match-days.ts"
import { competitionMatches, planZone } from "./match-model.ts"

/** Days in a row that one stage plays at one place, such as "Swiss · Vietnam, 3–6 Dec". */
export type CalendarRun = { stageCode: string; start: string; end: string; venue: CompetitionVenue | null }
/** A day with matches: how many, and the run of days it belongs to. */
export type PlayDay = { day: string; matches: number; run: number }
export type MatchCalendar = { runs: CalendarRun[]; days: PlayDay[] }

const DAY = 86_400_000
const toTime = (day: string) => Date.parse(`${day}T00:00:00Z`)
const toDay = (time: number) => new Date(time).toISOString().slice(0, 10)
const next = (day: string) => toDay(toTime(day) + DAY)

/** The place a stage plays on a day: one given for those days, else the stage's own, else none. */
export function venueOn(venues: CompetitionVenue[], stageCode: string, day: string): CompetitionVenue | null {
  return (
    venues.find((venue) => venue.startsOn && venue.startsOn <= day && (venue.endsOn ?? venue.startsOn) >= day) ??
    venues.find((venue) => !venue.startsOn && venue.stageCode === stageCode) ??
    null
  )
}

/**
 * The days a competition plays, in its organizer's zone: each day with how many matches it has, and the runs of days
 * each stage plays at one place. A match without its hour counts on the day its plan gives.
 */
export function matchCalendar(view: CompetitionView): MatchCalendar | null {
  const { plan } = view.content
  const zone = planZone(plan)
  const days = new Map<string, Map<string, number>>()
  for (const entry of competitionMatches([view])) {
    const day = playDay(entry, zone)
    if (!day) continue
    const stages = days.get(day) ?? new Map<string, number>()
    stages.set(entry.match.stageCode, (stages.get(entry.match.stageCode) ?? 0) + 1)
    days.set(day, stages)
  }
  if (!days.size) return null
  const runs: CalendarRun[] = []
  const played: PlayDay[] = []
  for (const day of [...days.keys()].sort()) {
    const counts = [...days.get(day)!]
    const [stageCode] = counts.sort((x, y) => y[1] - x[1])[0]!
    const venue = venueOn(plan.venues, stageCode, day)
    const last = runs.at(-1)
    if (last && last.stageCode === stageCode && last.venue === venue && next(last.end) === day) last.end = day
    else runs.push({ stageCode, start: day, end: day, venue })
    played.push({ day, matches: counts.reduce((sum, [, count]) => sum + count, 0), run: runs.length - 1 })
  }
  return { runs, days: played }
}

/** Play days split where a rest day falls between two of them: the stretches a stage plays without a break. */
export function playStretches<Day extends { day: string }>(days: Day[]): Day[][] {
  const stretches: Day[][] = []
  for (const day of days) {
    const stretch = stretches.at(-1)
    if (stretch && next(stretch.at(-1)!.day) === day.day) stretch.push(day)
    else stretches.push([day])
  }
  return stretches
}
