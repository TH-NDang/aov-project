/** When a competition is played, as its record says: its days or, while no day is set, the months it is due in. */
export type EventDates = {
  startsOn?: string | null
  endsOn?: string | null
  expectedFrom?: string | null
  expectedUntil?: string | null
}

/**
 * The first and the last day of a competition (`2027-02-20`). One known by its months alone is not `exact`: it takes
 * those months whole, from the first day of the first to the last day of the last.
 */
export type EventSpan = { from: string; until: string; exact: boolean }

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

const day = (value: string | null | undefined) => value?.slice(0, 10) || null
const month = (value: string | null | undefined) => (value && MONTH.test(value) ? value : null)

function lastDayOf(value: string) {
  const [year, number] = value.split("-").map(Number)
  return `${value}-${new Date(Date.UTC(year!, number!, 0)).getUTCDate()}`
}

/** The months a competition without a day is due in; null once a day is known, or when nothing tells. */
export function expectedMonths({ startsOn, endsOn, expectedFrom, expectedUntil }: EventDates) {
  const from = day(startsOn) || day(endsOn) ? null : month(expectedFrom)
  if (!from) return null
  const until = month(expectedUntil)
  return { from, until: until && until > from ? until : from }
}

/** The days a competition takes; null while neither a day nor a month of it is known. */
export function eventSpan(dates: EventDates): EventSpan | null {
  const from = day(dates.startsOn) ?? day(dates.endsOn)
  if (from) return { from, until: day(dates.endsOn) ?? from, exact: true }
  const months = expectedMonths(dates)
  return months && { from: `${months.from}-01`, until: lastDayOf(months.until), exact: false }
}

const englishMonth = (value: string, year: boolean) =>
  new Intl.DateTimeFormat("en", { month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(
    Date.parse(`${value}-01T00:00:00Z`),
  )

/** The months a competition is due in, in words such as "Feb – Apr 2027". Null where `expectedMonths` gives none. */
export function monthsText(dates: EventDates, locale = "vi") {
  const months = expectedMonths(dates)
  if (!months) return null
  const { from, until } = months
  const sameYear = from.slice(0, 4) === until.slice(0, 4)
  if (locale.startsWith("en"))
    return `${from === until ? "" : `${englishMonth(from, !sameYear)} – `}${englishMonth(until, true)}`
  const written = (value: string) => `${Number(value.slice(5))}/${value.slice(0, 4)}`
  return `Tháng ${from === until ? "" : `${sameYear ? Number(from.slice(5)) : written(from)} – `}${written(until)}`
}

/** The same, said to be no more than expected: "Expected Feb – Apr 2027". */
export function expectedMonthsText(dates: EventDates, locale = "vi") {
  const words = monthsText(dates, locale)
  if (!words) return null
  return locale.startsWith("en") ? `Expected ${words}` : `Dự kiến ${words.toLowerCase()}`
}
