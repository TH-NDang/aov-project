import type { FormerLogo } from "@aov/community-contracts"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"

type Say = (vi: string, en: string) => string

/** A year, a month or a day, as exact as the source gave it, in the reader's language. */
export function partialDateText(value: string, languageTag: string): string {
  const [year, month, day] = value.split("-")
  if (!month) return year ?? value
  const vietnamese = languageTag.toLowerCase().startsWith("vi")
  if (!day)
    return formatCalendarDate(
      `${value}-01`,
      vietnamese ? { month: "numeric", year: "numeric" } : { month: "short", year: "numeric" },
      languageTag,
    )
  return formatCalendarDate(
    value,
    vietnamese
      ? { day: "numeric", month: "numeric", year: "numeric" }
      : { day: "numeric", month: "short", year: "numeric" },
    languageTag,
  )
}

/** When a former logo was in use, as far as its source says; null when it says nothing. */
export function formerLogoPeriod(
  logo: Pick<FormerLogo, "usedFrom" | "usedUntil">,
  text: Say,
  languageTag: string,
): string | null {
  const from = logo.usedFrom ? partialDateText(logo.usedFrom, languageTag) : null
  const until = logo.usedUntil ? partialDateText(logo.usedUntil, languageTag) : null
  if (from && until) return from === until ? from : `${from} – ${until}`
  if (until) return text(`Đến ${until}`, `Until ${until}`)
  if (from) return text(`Từ ${from}`, `From ${from}`)
  return null
}

/** The site a source link points to, without its www, for a link that names where a logo comes from. */
export function sourceSite(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const { hostname } = new URL(url)
    return hostname.replace(/^www\./, "") || null
  } catch {
    return null
  }
}
