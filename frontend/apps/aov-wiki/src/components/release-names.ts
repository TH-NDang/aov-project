import type { LocaleText } from "@aov/ui/lib/locale-text"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { releaseSection, releaseSectionName, type Release } from "../lib/skin-release"

/** The month and year of a release in figures ("11/2026"), or its year alone, for a small chip on a card. */
export function releaseShortName(release: Release) {
  const year = release.releasedOn.slice(0, 4)
  return release.datePrecision === "YEAR" ? year : `${release.releasedOn.slice(5, 7)}/${year}`
}

/** A release in figures for a card's small line: the day where it is known ("08/04/2026"), else "06/2017" or "2017". */
export function releaseFigure(release: Release, locale: string) {
  return release.datePrecision === "DAY"
    ? formatCalendarDate(release.releasedOn, { day: "2-digit", month: "2-digit", year: "numeric" }, locale)
    : releaseShortName(release)
}

/** When something came out, as precisely as it is known: a day, a month or a year. */
export function releaseDateName(release: Release, text: LocaleText, locale: string) {
  if (release.datePrecision === "DAY") return formatCalendarDate(release.releasedOn, undefined, locale)
  return releaseSectionName(releaseSection(release), text, locale)
}
