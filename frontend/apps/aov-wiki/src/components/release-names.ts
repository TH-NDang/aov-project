import type { LocaleText } from "@aov/ui/lib/locale-text"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { NO_RELEASE, releaseSection, type Release } from "../lib/skin-release"

/** A month of the release view by name ("Tháng 11/2026", "November 2026"), a year alone, or "no date yet". */
export function releaseSectionName(key: string, text: LocaleText) {
  if (key === NO_RELEASE) return text("Chưa rõ ngày ra mắt", "Release date not known yet")
  const [year, month] = key.split("-")
  if (!month) return text(`Năm ${year}, chưa rõ tháng`, `${year}, month not known`)
  const named = formatCalendarDate(`${key}-01`, { month: "long", year: "numeric" }, "en-US")
  return text(`Tháng ${Number(month)}/${year}`, `${named}`)
}

/** The month and year of a release in figures ("11/2026"), or its year alone, for a small chip on a card. */
export function releaseShortName(release: Release, locale: string) {
  if (release.datePrecision === "YEAR") return release.releasedOn.slice(0, 4)
  return formatCalendarDate(release.releasedOn, { month: "2-digit", year: "numeric" }, locale)
}

/** When something came out, as precisely as it is known: a day, a month or a year. */
export function releaseDateName(release: Release, text: LocaleText, locale: string) {
  if (release.datePrecision === "DAY") return formatCalendarDate(release.releasedOn, undefined, locale)
  return releaseSectionName(releaseSection(release), text)
}
