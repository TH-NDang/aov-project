import { formatInZone } from "@aov/ui/lib/time-zone"

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }
const DAY_THIS_YEAR: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric" }

/** The day something was read from the game, without its year while that is the year now. */
export function captureDay(time: string, zone: string) {
  const yearOf = (at: string) => formatInZone(at, zone, { year: "numeric" })
  return formatInZone(time, zone, yearOf(time) === yearOf(new Date().toISOString()) ? DAY_THIS_YEAR : DAY)
}
