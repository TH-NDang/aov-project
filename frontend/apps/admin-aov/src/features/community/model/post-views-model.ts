import type { ViewDay, ViewReport } from "@aov/community-contracts/post-views"
import { dayMonth, formatCalendarDate } from "@aov/ui/lib/time-zone"

/** The periods views are read for, in days up to and with today. */
export const VIEW_PERIODS = [7, 30, 90] as const

const DAY_MS = 86_400_000
const moved = (day: string, by: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY_MS).toISOString().slice(0, 10)

/** A day with the name it has in the week. */
export const dayName = (day: string) => `${formatCalendarDate(day, { weekday: "long" })} ${dayMonth(day)}`

/** Whether the site counted all through the period before, so the two can be told against each other. */
export const hasBefore = ({ since, days }: ViewReport) => !!since && since <= moved(days[0]!.day, -days.length)

/** The day counting began, when it lies within the period: the days before it are unknown, not empty. */
export const beganWithin = ({ since, days }: ViewReport) => (since && since > days[0]!.day ? since : null)

/** The number at the top of the chart: round, even so that half of it is whole, and no lower than the highest day. */
export function chartTop(days: readonly ViewDay[]) {
  const most = Math.max(1, ...days.map(({ views }) => views))
  const unit = 10 ** Math.floor(Math.log10(most))
  return [1, 2, 4, 6, 8, 10].map((step) => step * unit).find((top) => top >= most && top % 2 === 0)!
}

/** The days named under the chart: each of a week, else whole weeks apart, counted back from today. */
export function namedDays(days: readonly ViewDay[]): ReadonlySet<number> {
  const step = days.length <= 7 ? 1 : days.length <= 31 ? 7 : 21
  return new Set(days.map((_, index) => index).filter((index) => (days.length - 1 - index) % step === 0))
}

/** The day read the most, the later one of two alike; none while nothing was read. */
export function busiest(days: readonly ViewDay[]) {
  let best = -1
  for (const [index, { views }] of days.entries()) if (views && views >= (days[best]?.views ?? 0)) best = index
  return best
}
