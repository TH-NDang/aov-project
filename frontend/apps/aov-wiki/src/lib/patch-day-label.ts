import { calendarDaysBetween, dayKeyInZone, isCalendarDate } from "@aov/ui/lib/time-zone"
import { isEnglishLocale } from "@aov/ui/lib/locale-text"

/**
 * Day and month as the home list writes them (vi-VN would join these two parts with a dash), or the year alone. A
 * calendar date is read as written; a moment is read on the market's calendar.
 */
export function patchDayLabel(value: string, timeZone: string, part: "day" | "year" = "day") {
  const day = isCalendarDate(value) ? value : dayKeyInZone(value, timeZone)
  return part === "year" ? day.slice(0, 4) : `${day.slice(8, 10)}/${day.slice(5, 7)}`
}

/**
 * How long ago a version came out, in whole calendar days of the market (today, yesterday, 12 days ago), then in weeks
 * from the second one on, in months from the second one on, and in years. Nothing for a day still to come. It stands
 * beside the day and never instead of it: readers name a version by its day, and two versions of one month would read
 * the same.
 */
export function patchAgo(value: string, timeZone: string, locale: string, now: Date = new Date()) {
  const days = calendarDaysBetween(value, now, timeZone)
  if (!(days >= 0)) return undefined
  const [unit, size]: [Intl.RelativeTimeFormatUnit, number] =
    days < 14 ? ["day", 1] : days < 61 ? ["week", 7] : days < 365 ? ["month", 30.44] : ["year", 365.25]
  const format = new Intl.RelativeTimeFormat(isEnglishLocale(locale) ? "en-US" : "vi-VN", { numeric: "auto" })
  const words = format.format(-Math.max(days < 14 ? 0 : 1, Math.floor(days / size)), unit)
  return words.charAt(0).toLocaleUpperCase(locale) + words.slice(1)
}
