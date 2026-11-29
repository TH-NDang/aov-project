import { dayKeyInZone, isCalendarDate } from "@aov/ui/lib/time-zone"

/**
 * Day and month as the home list writes them (vi-VN would join these two parts with a dash), or the year alone. A
 * calendar date is read as written; a moment is read on the market's calendar.
 */
export function patchDayLabel(value: string, timeZone: string, part: "day" | "year" = "day") {
  const day = isCalendarDate(value) ? value : dayKeyInZone(value, timeZone)
  return part === "year" ? day.slice(0, 4) : `${day.slice(8, 10)}/${day.slice(5, 7)}`
}
