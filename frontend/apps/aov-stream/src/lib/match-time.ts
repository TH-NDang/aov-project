import { calendarDaysBetween, formatCalendarDate, formatInZone } from "@aov/ui/lib/time-zone"

/**
 * A day and a month without the year. Vietnamese data puts a dash between them in this form alone; they read with a
 * slash like every other date.
 */
const slashed = (day: string, locale: string) =>
  locale.startsWith("vi") ? day.replace(/^(\d{1,2})-(\d{1,2})$/, "$1/$2") : day

export const dayMonth = (day: string, locale = "vi-VN") =>
  slashed(formatCalendarDate(day, { day: "2-digit", month: "2-digit" }, locale), locale)

export const dayMonthInZone = (at: number, timeZone: string, locale = "vi-VN") =>
  slashed(formatInZone(at, timeZone, { day: "2-digit", month: "2-digit" }, locale), locale)

const NEAR = {
  "-1": ["Hôm qua", "Yesterday"],
  "0": ["Hôm nay", "Today"],
  "1": ["Ngày mai", "Tomorrow"],
} as const

/** How many days within which a day reads by its distance from today ("in 3 days") rather than by its weekday. */
export const NEAR_DAYS = 6

/** How far a day is from today in words: today, tomorrow, yesterday, "in 3 days", "3 days ago". */
export function dayDistance(apart: number, locale = "vi-VN") {
  const english = locale.startsWith("en")
  const near = NEAR[String(apart) as keyof typeof NEAR]
  if (near) return english ? near[1] : near[0]
  const count = Math.abs(apart)
  if (apart > 0) return english ? `In ${count} days` : `${count} ngày nữa`
  return english ? `${count} days ago` : `${count} ngày trước`
}

const DAY = 86_400

/** The units of a rough distance from now, largest first: the Vietnamese word, the English unit and its seconds. */
const ROUGH = [
  ["năm", "year", 365 * DAY],
  ["tháng", "month", 30 * DAY],
  ["tuần", "week", 7 * DAY],
  ["ngày", "day", DAY],
  ["giờ", "hour", 3600],
  ["phút", "minute", 60],
] as const

const NOW = ["Bây giờ", "Now"] as const
const AGO = ["trước", "ago"] as const
const AHEAD = ["nữa", "from now"] as const

/**
 * How far a moment is from now in round words, either way, as a video site says it: "3 giờ trước", "2 tháng trước",
 * "5 ngày nữa". For a short line where the exact time shows when it is pointed at.
 */
export function roughDistance(at: number, now: number, locale = "vi-VN") {
  const seconds = (at - now) / 1000
  const size = Math.abs(seconds)
  const english = locale.startsWith("en")
  const unit = ROUGH.find(([, , length]) => size >= length)
  if (!unit) return english ? NOW[1] : NOW[0]
  const count = Math.floor(size / unit[2])
  const said = new Intl.RelativeTimeFormat("en", { numeric: "always" }).format(Math.sign(seconds) * count, unit[1])
  return english ? said : `${count} ${unit[0]} ${(seconds < 0 ? AGO : AHEAD)[0]}`
}

/** The hour a match starts, for a list that already names the day. */
export const matchClock = (at: number, timeZone: string, locale = "vi-VN") =>
  formatInZone(at, timeZone, { hour: "2-digit", minute: "2-digit" }, locale)

/**
 * When a match starts, in the fewest words that place it: the day by name when it is next to today, the weekday and
 * the date otherwise, and the year only when it is another one.
 */
export function matchTimeText(at: number, timeZone: string, now: number, locale = "vi-VN") {
  const english = locale.startsWith("en")
  const clock = matchClock(at, timeZone, locale)
  const near = NEAR[String(calendarDaysBetween(now, at, timeZone)) as keyof typeof NEAR]
  if (near) return `${clock} ${(english ? near[1] : near[0]).toLocaleLowerCase(locale)}`
  const year = (value: number) => formatInZone(value, timeZone, { year: "numeric" }, locale)
  const day = formatInZone(
    at,
    timeZone,
    year(at) === year(now)
      ? { weekday: "short", day: "2-digit", month: "2-digit" }
      : { day: "2-digit", month: "2-digit", year: "numeric" },
    locale,
  )
  return `${clock} ${day}`
}

/**
 * Calendar days (yyyy-mm-dd) as runs of days in a row, such as "03–06/12, 09/12" in Vietnamese; a run that crosses a
 * month, or any run in another language, writes both of its ends in full.
 */
export function dayRuns(days: readonly string[], locale = "vi-VN") {
  const runs: [string, string][] = []
  for (const day of [...new Set(days)].sort()) {
    const last = runs.at(-1)
    if (last && Date.parse(`${day}T00:00:00Z`) - Date.parse(`${last[1]}T00:00:00Z`) === 86_400_000) last[1] = day
    else runs.push([day, day])
  }
  return runs
    .map(([start, end]) =>
      start === end
        ? dayMonth(start, locale)
        : locale.startsWith("vi") && start.slice(0, 7) === end.slice(0, 7)
          ? `${start.slice(8)}–${dayMonth(end, locale)}`
          : `${dayMonth(start, locale)}–${dayMonth(end, locale)}`,
    )
    .join(", ")
}
