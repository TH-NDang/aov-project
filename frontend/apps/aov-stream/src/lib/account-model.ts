import { calendarDaysBetween, type TimeValue } from "@aov/ui/lib/time-zone"

/** Which part of a list by time an item falls in, by the reader's own calendar. */
export type DayPart = "today" | "yesterday" | "earlier"

/**
 * A list cut into today, yesterday and earlier as the reader's time zone counts days, by the time `at` gives. The
 * order of the items is kept, so a day that comes back later in the list starts a part of its own instead of pulling lines forward.
 */
export function cutByDay<T>(items: readonly T[], at: (item: T) => string, now: TimeValue, timeZone: string) {
  const parts: { day: DayPart; items: T[] }[] = []
  for (const item of items) {
    const days = calendarDaysBetween(at(item), now, timeZone)
    const day: DayPart = days <= 0 ? "today" : days === 1 ? "yesterday" : "earlier"
    const last = parts.at(-1)
    if (last?.day === day) last.items.push(item)
    else parts.push({ day, items: [item] })
  }
  return parts
}

/** The month and year an account was made, such as "March 2026" in English; nothing for an unknown or broken date. */
export function memberSince(createdAt: string | null | undefined, locale: string, timeZone: string) {
  const date = createdAt ? new Date(createdAt) : null
  if (!date || Number.isNaN(date.getTime())) return null
  try {
    return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone }).format(date)
  } catch {
    return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(date)
  }
}
