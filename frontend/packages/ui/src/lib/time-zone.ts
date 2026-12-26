import { localeText } from "@aov/ui/lib/locale-text"
import { useSyncExternalStore } from "react"
import { createAccountPreference } from "@aov/ui/lib/account-preference"
import { dateFormat } from "@aov/ui/lib/date-format"

export { dateFormat, usableLocale } from "@aov/ui/lib/date-format"

/** The zones offered in settings. A value outside this list stays selectable where it is already stored. */
export const COMMON_TIME_ZONES: readonly { value: string; vi: string; en: string }[] = [
  { value: "Asia/Ho_Chi_Minh", vi: "Việt Nam", en: "Vietnam" },
  { value: "Asia/Bangkok", vi: "Thái Lan", en: "Thailand" },
  { value: "Asia/Jakarta", vi: "Jakarta", en: "Jakarta" },
  { value: "Asia/Singapore", vi: "Singapore", en: "Singapore" },
  { value: "Asia/Kuala_Lumpur", vi: "Malaysia", en: "Malaysia" },
  { value: "Asia/Manila", vi: "Philippines", en: "Philippines" },
  { value: "Asia/Taipei", vi: "Đài Loan", en: "Taiwan" },
  { value: "Asia/Hong_Kong", vi: "Hồng Kông", en: "Hong Kong" },
  { value: "Asia/Shanghai", vi: "Trung Quốc", en: "China" },
  { value: "Asia/Tokyo", vi: "Nhật Bản", en: "Japan" },
  { value: "Asia/Seoul", vi: "Hàn Quốc", en: "South Korea" },
  { value: "Asia/Kolkata", vi: "Ấn Độ", en: "India" },
  { value: "Australia/Sydney", vi: "Sydney", en: "Sydney" },
  { value: "Europe/London", vi: "Anh", en: "United Kingdom" },
  { value: "Europe/Paris", vi: "Paris", en: "Paris" },
  { value: "America/New_York", vi: "New York", en: "New York" },
  { value: "America/Los_Angeles", vi: "Los Angeles", en: "Los Angeles" },
  { value: "UTC", vi: "UTC", en: "UTC" },
]

/**
 * The zone of each game market, as the server keeps it (patch.region). Indonesia spans three zones; Jakarta's stands
 * for it.
 */
export const MARKET_TIME_ZONES: Readonly<Record<string, string>> = {
  VN: "Asia/Ho_Chi_Minh",
  TH: "Asia/Bangkok",
  TW: "Asia/Taipei",
  ID: "Asia/Jakarta",
  GLOBAL: "UTC",
}

/** Browsers still report some legacy names, for example Chrome's Asia/Saigon for Vietnam. */
const ZONE_ALIASES: Record<string, string> = {
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Calcutta": "Asia/Kolkata",
  "Etc/UTC": "UTC",
  "Etc/GMT": "UTC",
  GMT: "UTC",
}

export const canonicalTimeZone = (zone: string) => ZONE_ALIASES[zone] ?? zone

const checkedZones = new Map<string, boolean>()

export function isValidTimeZone(zone: unknown): zone is string {
  if (typeof zone !== "string" || !zone || zone.length > 64) return false
  let valid = checkedZones.get(zone)
  if (valid === undefined) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: zone })
      valid = true
    } catch {
      valid = false
    }
    checkedZones.set(zone, valid)
  }
  return valid
}

let deviceZone: string | undefined

/** Read once per page: every time on screen asks for this on every render, and building a formatter is slow. */
export function browserTimeZone() {
  if (deviceZone === undefined) {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
      deviceZone = zone ? canonicalTimeZone(zone) : "UTC"
    } catch {
      deviceZone = "UTC"
    }
  }
  return deviceZone
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`
  let cached = formatters.get(key)
  if (!cached) {
    // A stored locale or zone this browser does not know must not take the page down.
    const timeZone = isValidTimeZone(options.timeZone) ? options.timeZone : "UTC"
    cached = dateFormat(locale, { ...options, timeZone })
    formatters.set(key, cached)
  }
  return cached
}

export type TimeValue = string | number | Date

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/

/** A value with no time of day stands for a whole day and must never move through a time zone. */
export const isCalendarDate = (value: unknown): value is string =>
  typeof value === "string" && CALENDAR_DATE.test(value)

/** Reads a moment in time; calendar dates are not moments, so they return null. */
export function toInstant(value: TimeValue | null | undefined) {
  if (value === null || value === undefined || value === "" || isCalendarDate(value)) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export const DATE_TIME_FORMAT: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
}

/** Formats a moment in the given zone. An invalid value returns an empty string. */
export function formatInZone(
  value: TimeValue | null | undefined,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = DATE_TIME_FORMAT,
  locale = "vi-VN",
) {
  const date = toInstant(value)
  return date ? formatWithDateChoice(formatter(locale, { ...options, timeZone }), date, options) : ""
}

const TIME_PARTS = new Set<keyof Intl.DateTimeFormatOptions>([
  "hour",
  "minute",
  "second",
  "fractionalSecondDigits",
  "hour12",
  "hourCycle",
  "timeStyle",
  "timeZoneName",
  "dayPeriod",
])

/** Formats a yyyy-mm-dd date exactly as written, whatever the zone of the reader. */
export function formatCalendarDate(
  value: string,
  options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" },
  locale = "vi-VN",
) {
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return value
  const dateParts = Object.fromEntries(
    Object.entries(options).filter(([key]) => !TIME_PARTS.has(key as keyof Intl.DateTimeFormatOptions)),
  ) as Intl.DateTimeFormatOptions
  const usable = Object.keys(dateParts).length
    ? dateParts
    : { day: "2-digit" as const, month: "2-digit" as const, year: "numeric" as const }
  return formatWithDateChoice(formatter(locale, { ...usable, timeZone: "UTC" }), date, usable)
}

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

/** The calendar day of a moment in a zone, as yyyy-mm-dd. Use it to group or compare by day. */
export function dayKeyInZone(value: TimeValue | null | undefined, timeZone: string) {
  const date = toInstant(value)
  if (!date) return ""
  return formatter("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date)
}

/** Whole calendar days from `from` to `to`, counted on the wall calendar of the zone. */
export function calendarDaysBetween(from: TimeValue, to: TimeValue, timeZone: string) {
  const day = (value: TimeValue) => (isCalendarDate(value) ? value : dayKeyInZone(value, timeZone))
  const start = Date.parse(`${day(from)}T00:00:00Z`)
  const end = Date.parse(`${day(to)}T00:00:00Z`)
  return Math.round((end - start) / 86_400_000)
}

/** How many minutes a zone is ahead of UTC at a moment; it depends on the moment where clocks change. */
export function utcOffsetMinutes(timeZone: string, at: TimeValue = Date.now()) {
  const date = toInstant(at) ?? new Date()
  const name = formatter("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value
  const match = name?.match(/GMT([+-])(\d{2}):(\d{2})/)
  if (!match) return 0
  return (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]))
}

/** The offset of a zone at a moment, such as UTC+7 or UTC-4. */
export function utcOffsetLabel(timeZone: string, at: TimeValue = Date.now()) {
  const offset = utcOffsetMinutes(timeZone, at)
  const minutes = Math.abs(offset) % 60
  const hours = Math.floor(Math.abs(offset) / 60)
  return `UTC${offset < 0 ? "-" : "+"}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`
}

/** A readable zone name with its offset: "Vietnam (UTC+7)", "UTC", or the IANA name outside the common list. */
export function timeZoneLabel(timeZone: string, at: TimeValue = Date.now(), locale = "vi-VN") {
  const zone = canonicalTimeZone(timeZone)
  if (zone === "UTC") return "UTC"
  if (!isValidTimeZone(zone)) return timeZone.replaceAll("_", " ")
  const common = COMMON_TIME_ZONES.find((option) => option.value === zone)
  const name = common ? localeText(locale)(common.vi, common.en) : zone.replaceAll("_", " ")
  return `${name} (${utcOffsetLabel(zone, at)})`
}

const preference = createAccountPreference({
  storageKey: "aov:time-zone:v1",
  read: (value) => (isValidTimeZone(value) ? canonicalTimeZone(value) : null),
  accountValue: browserTimeZone,
})

/** The zone the user picked, or null while they follow the zone of their device. */
export const timeZoneChoice = preference.choice

/** The zone every moment is shown in: the user's choice, otherwise the browser's. */
export const currentTimeZone = () => timeZoneChoice() ?? browserTimeZone()

/**
 * Names the zone the page is showing. An unchosen zone is named after the device because browsers report one city for
 * a whole offset: Windows in Vietnam reports Asia/Bangkok, which would read as Thailand.
 */
export function shownTimeZoneLabel(at: TimeValue = Date.now(), locale = "vi-VN") {
  const chosen = timeZoneChoice()
  if (chosen) return timeZoneLabel(chosen, at, locale)
  return `${localeText(locale)("Theo thiết bị", "This device")} (${utcOffsetLabel(browserTimeZone(), at)})`
}

export const useTimeZoneChoice = preference.useChoice

export const useUserTimeZone = () => useSyncExternalStore(preference.subscribe, currentTimeZone, currentTimeZone)

/** Whether the latest choice failed to reach the signed-in profile, so a control can say so when it opens again. */
export const timeZoneSaveFailed = preference.saveFailed

export const useTimeZoneSaveFailed = preference.useSaveFailed

/** Applies a choice from a settings control at once, keeps it across visits and saves it to a signed-in profile. */
export const chooseTimeZone = preference.choose

/**
 * Connects the signed-in profile (`user_profile.profile.time_zone`), which is shared across the apps: a saved profile
 * replaces this browser's choice when it loads or changes, and a new choice is written back through `save`. A profile
 * that was never saved holds only a server default, so it neither overrides the choice nor receives it.
 */
export function useAccountTimeZone(
  profile: { id: string | null; timeZone: string } | null | undefined,
  save?: (zone: string) => Promise<unknown>,
) {
  const saved = profile?.id ? profile.timeZone : null
  preference.useAccount(saved, !!saved, save)
}

/** How a user likes dates written. AUTO follows the language they read in. */
export const DATE_FORMATS = ["AUTO", "DMY", "MDY", "YMD"] as const
export type DateFormat = (typeof DATE_FORMATS)[number]

export const isDateFormat = (value: unknown): value is DateFormat =>
  typeof value === "string" && (DATE_FORMATS as readonly string[]).includes(value)

const formatPreference = createAccountPreference({
  storageKey: "aov-date-format",
  read: (value) => (isDateFormat(value) ? value : null),
  accountValue: () => "AUTO",
})

export const dateFormatChoice = () => (formatPreference.choice() as DateFormat | null) ?? "AUTO"

export const useDateFormat = () => useSyncExternalStore(formatPreference.subscribe, dateFormatChoice, dateFormatChoice)

/** Applies a choice at once, keeps it across visits and saves it to a signed-in profile. */
export const chooseDateFormat = (next: DateFormat) => formatPreference.choose(next)

/**
 * Connects the signed-in profile, shared across the apps: a saved format replaces this browser's when it loads, and a
 * new choice is written back through `save`. A profile that was never saved holds only a default, so it does neither.
 */
export function useAccountDateFormat(
  profile: { id: string | null; dateFormat?: string | null } | null | undefined,
  save?: (format: string) => Promise<unknown>,
) {
  formatPreference.useAccount(profile?.id ? profile.dateFormat : null, !!profile?.id, save)
}

const NUMERIC = new Set(["2-digit", "numeric"])
const TIME_TYPES = new Set(["hour", "minute", "second", "dayPeriod", "fractionalSecond"])

/**
 * Writes a formatted date in the chosen order. Only an all-number date can be reordered: a month written as a word already
 * reads the same everywhere, so it stays as the language has it.
 */
export function formatWithDateChoice(
  formatter: Intl.DateTimeFormat,
  date: Date,
  options: Intl.DateTimeFormatOptions,
  format: DateFormat = dateFormatChoice(),
) {
  if (format === "AUTO" || !options.day || !NUMERIC.has(String(options.month))) return formatter.format(date)

  const parts = formatter.formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value
  const day = part("day")
  const month = part("month")
  const year = part("year")
  if (!day || !month) return formatter.format(date)

  const pieces = format === "YMD" ? [year, month, day] : format === "MDY" ? [month, day, year] : [day, month, year]
  const numbers = pieces.filter(Boolean).join(format === "YMD" ? "-" : "/")
  const weekday = part("weekday")
  const written = weekday ? `${weekday}, ${numbers}` : numbers

  const timeAt = parts.flatMap((entry, index) => (TIME_TYPES.has(entry.type) ? [index] : []))
  if (!timeAt.length) return written
  const time = parts
    .slice(timeAt[0], timeAt[timeAt.length - 1] + 1)
    .map((entry) => entry.value)
    .join("")
  const dateAt = parts.findIndex((entry) => entry.type === "day" || entry.type === "month" || entry.type === "year")
  return timeAt[0] < dateAt ? `${time} ${written}` : `${written} ${time}`
}

/** An example of each format, so a person can choose by looking rather than by reading a pattern. */
export function dateFormatLabel(format: DateFormat, locale = "vi-VN") {
  if (format === "AUTO") return localeText(locale)("Theo ngôn ngữ", "Follow my language")
  return format === "YMD" ? "2026-12-31" : format === "MDY" ? "12/31/2026" : "31/12/2026"
}
