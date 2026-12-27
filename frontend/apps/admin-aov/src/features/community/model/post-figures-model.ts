import type { PostFigures, PostMeasure } from "@aov/community-contracts/post-figures"
import { dayMonth, formatCalendarDate } from "@aov/ui/lib/time-zone"

/** The periods figures are read for, in days up to and with today. */
export const PERIODS = [7, 30, 90] as const

export const MEASURES: readonly PostMeasure[] = ["VIEWS", "LIKES"]

export const measureNames: Record<PostMeasure, { name: string; ranking: string; writers: string }> = {
  VIEWS: { name: "Lượt xem", ranking: "Xem nhiều", writers: "Người đăng được xem nhiều" },
  LIKES: { name: "Lượt thích", ranking: "Thích nhiều", writers: "Người đăng được thích nhiều" },
}

export type DayAmount = { day: string; amount: number }

/** One measure of a period, by itself. */
export interface Measured {
  total: number
  /** What the period before had; null when the site did not count all through it. */
  before: number | null
  /** The day counting began, when it lies within the period: the days before it are unknown, not empty. */
  began: string | null
  /** Whether anything was counted yet; without it no day can be told from another. */
  counted: boolean
  days: DayAmount[]
}

const DAY_MS = 86_400_000
const moved = (day: string, by: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY_MS).toISOString().slice(0, 10)

/** Likes are on record from the first one; views only since the site counts them. */
export function measured(figures: PostFigures, measure: PostMeasure): Measured {
  if (measure === "LIKES")
    return {
      total: figures.likes,
      before: figures.likesBefore,
      began: null,
      counted: true,
      days: figures.days.map(({ day, likes }) => ({ day, amount: likes })),
    }
  const { viewsSince: since, days } = figures
  const first = days[0]!.day
  return {
    total: figures.views,
    before: since && since <= moved(first, -days.length) ? figures.viewsBefore : null,
    began: since && since > first ? since : null,
    counted: !!since,
    days: days.map(({ day, views }) => ({ day, amount: views })),
  }
}

/** A day with the name it has in the week. */
export const dayName = (day: string) => `${formatCalendarDate(day, { weekday: "long" })} ${dayMonth(day)}`

/** The number at the top of the chart: round, even so that half of it is whole, and no lower than the highest day. */
export function chartTop(days: readonly DayAmount[]) {
  const most = Math.max(1, ...days.map(({ amount }) => amount))
  const unit = 10 ** Math.floor(Math.log10(most))
  return [1, 2, 4, 6, 8, 10].map((step) => step * unit).find((top) => top >= most && top % 2 === 0)!
}

/** The days named under the chart: each of a week, else whole weeks apart, counted back from today. */
export function namedDays(days: readonly DayAmount[]): ReadonlySet<number> {
  const step = days.length <= 7 ? 1 : days.length <= 31 ? 7 : 21
  return new Set(days.map((_, index) => index).filter((index) => (days.length - 1 - index) % step === 0))
}

/** The day that had the most, the later one of two alike; none while no day had any. */
export function busiest(days: readonly DayAmount[]) {
  let best = -1
  for (const [index, { amount }] of days.entries()) if (amount && amount >= (days[best]?.amount ?? 0)) best = index
  return best
}
