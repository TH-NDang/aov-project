import { MARKET_TIME_ZONES, formatInZone, utcOffsetMinutes } from "@aov/ui/lib/time-zone"

/** The markets the game runs in, in the order the site names them everywhere. */
export const MAIN_REGIONS = ["VN", "TH", "TW", "ID"] as const

export type RegionClock = {
  code: (typeof MAIN_REGIONS)[number]
  /** The time on the wall there, without the half of the day. */
  clock: string
  /** AM or PM, where the reader's language counts twelve hours; empty where it counts twenty-four. */
  half: string
  /** How far that clock is from the reader's, such as "+1" or "\u22122:30"; null when both show the same. */
  apart: string | null
}

/** How far one clock is from another, in hours, with the minutes only where they are not whole. */
function hoursApart(minutes: number) {
  if (!minutes) return null
  const size = Math.abs(minutes)
  const rest = size % 60
  return `${minutes < 0 ? "\u2212" : "+"}${Math.floor(size / 60)}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`
}

/** What the clocks of the main regions show at a moment, for a reader whose page is in `timeZone`. */
export function regionClocks(now: number, timeZone: string, locale: string): RegionClock[] {
  const here = utcOffsetMinutes(timeZone, now)
  return MAIN_REGIONS.map((code) => {
    const zone = MARKET_TIME_ZONES[code]
    const [clock, half = ""] = formatInZone(now, zone, { hour: "2-digit", minute: "2-digit" }, locale).split(/\s/u)
    return { code, clock, half, apart: hoursApart(utcOffsetMinutes(zone, now) - here) }
  })
}
