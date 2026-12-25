import { formatCalendarDate } from "@aov/ui/lib/time-zone"

const DAY = /^\d{4}-\d{2}-\d{2}$/u

/** The day a patch came out in the reader's market; a patch named after its day stands in when none is set. */
export function patchDay(patch: { regionalDate?: string | null } | undefined, code: string | null | undefined) {
  const day = patch?.regionalDate?.slice(0, 10)
  if (day && DAY.test(day)) return day
  return code && DAY.test(code) ? code : null
}

/** A day of a hero's story as it is known: the whole day, or only its month or year. */
export function historyDay(date: string, precision: "DAY" | "MONTH" | "YEAR" | null | undefined, locale: string) {
  if (precision === "YEAR") return date.slice(0, 4)
  const options: Intl.DateTimeFormatOptions =
    precision === "MONTH"
      ? { month: "2-digit", year: "numeric" }
      : { day: "2-digit", month: "2-digit", year: "numeric" }
  return formatCalendarDate(date, options, locale)
}
