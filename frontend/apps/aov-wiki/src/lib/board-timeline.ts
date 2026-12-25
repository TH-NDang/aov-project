import { calendarDaysBetween } from "@aov/ui/lib/time-zone"
import type { BoardWeek } from "./board-week.ts"

/** How many days after the figures the line still runs on to today; an older week ends the line itself. */
const TODAY_WITHIN = 10

const daysFrom = (from: string, to: string) => calendarDaysBetween(from, to, "UTC")

/**
 * A line of days that holds the week shown, the week it is compared with and the patches around them, a day of room at
 * each end. Places and lengths are parts of the line, from 0 to 1; a day is as wide wherever it stands.
 */
export function boardTimeline({
  shown,
  before,
  patches,
  today,
}: {
  shown: BoardWeek
  before?: BoardWeek
  /** The markets' calendar days, oldest first. */
  patches: readonly string[]
  today: string
}) {
  const first = [shown.from, before?.from, ...patches].filter((day): day is string => !!day).sort()[0]!
  const sinceShown = daysFrom(shown.to, today)
  const hasToday = sinceShown > 0 && sinceShown <= TODAY_WITHIN
  const length = daysFrom(first, hasToday ? today : shown.to) + (hasToday ? 2 : 3)
  const at = (day: string) => (daysFrom(first, day) + 1) / length
  const span = ({ from, to }: BoardWeek) => ({ at: at(from), length: (daysFrom(from, to) + 1) / length })
  return { shown: span(shown), before: before && span(before), patches: patches.map(at), hasToday }
}
