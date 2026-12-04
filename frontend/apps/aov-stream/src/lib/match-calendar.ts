import type { CompetitionVenue, CompetitionView } from "@aov/community-contracts"
import { playDay } from "./match-days.ts"
import { competitionMatches, planZone } from "./match-model.ts"

/** Days in a row that one stage plays at one place: a band of the calendar, such as "Swiss · Việt Nam, 3–6 Dec". */
export type CalendarRun = { stageCode: string; start: string; end: string; venue: CompetitionVenue | null }
export type CalendarDay = { day: string; matches: number; run: number | null; inMonth: boolean }
/** A week of a month, Monday first, with the parts of the runs that fall in it as column spans. */
export type CalendarWeek = { days: CalendarDay[]; bands: { run: number; from: number; to: number; first: boolean }[] }
export type CalendarMonth = { month: string; weeks: CalendarWeek[] }
export type MatchCalendar = { runs: CalendarRun[]; months: CalendarMonth[] }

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
 * The calendar of a competition in its organizer's zone, month by month: each day with how many matches it has, and
 * the runs of days each stage plays at one place. A match without its hour counts on the day its plan gives.
 */
export function matchCalendar(view: CompetitionView): MatchCalendar | null {
  const { plan, tournament } = view.content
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
  const runOf = new Map<string, number>()
  for (const day of [...days.keys()].sort()) {
    const [stageCode] = [...days.get(day)!].sort((x, y) => y[1] - x[1])[0]!
    const venue = venueOn(plan.venues, stageCode, day)
    const last = runs.at(-1)
    if (last && last.stageCode === stageCode && last.venue === venue && next(last.end) === day) last.end = day
    else runs.push({ stageCode, start: day, end: day, venue })
    runOf.set(day, runs.length - 1)
  }
  const known = [...days.keys(), tournament.startsOn, tournament.endsOn].filter((day): day is string => !!day).sort()
  const months: CalendarMonth[] = []
  for (let month = known[0]!.slice(0, 7); month <= known.at(-1)!.slice(0, 7);) {
    const first = toTime(`${month}-01`)
    const monday = first - ((new Date(first).getUTCDay() + 6) % 7) * DAY
    const weeks: CalendarWeek[] = []
    for (let start = monday; toDay(start).slice(0, 7) <= month; start += 7 * DAY) {
      const week: CalendarDay[] = Array.from({ length: 7 }, (_, index) => {
        const day = toDay(start + index * DAY)
        const count = [...(days.get(day)?.values() ?? [])].reduce((sum, value) => sum + value, 0)
        return { day, matches: count, run: runOf.get(day) ?? null, inMonth: day.slice(0, 7) === month }
      })
      const bands: CalendarWeek["bands"] = []
      week.forEach(({ run, inMonth, day }, index) => {
        if (run == null || !inMonth) return
        const band = bands.at(-1)
        if (band && band.run === run && band.to === index - 1) band.to = index
        else bands.push({ run, from: index, to: index, first: runs[run]!.start === day })
      })
      weeks.push({ days: week, bands })
    }
    months.push({ month, weeks })
    const [year, number] = month.split("-").map(Number) as [number, number]
    month = number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, "0")}`
  }
  return { runs, months }
}
