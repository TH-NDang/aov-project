import { isVietnameseLocale, type LocaleText } from "@aov/ui/lib/locale-text"
import type { SkinEntry } from "./skin-api"
import { skinStanding } from "./skin-groups.ts"

/** How much of a release date is known: the day, only the month, or only the year (ADR-053). */
export type ReleasePrecision = "DAY" | "MONTH" | "YEAR"

/** When a hero or a skin came out in the market being read; the day is the first of the month or year when unknown. */
export interface Release {
  releasedOn: string
  datePrecision: ReleasePrecision
  sourceUrl?: string | null
}

/** The section of a skin whose release is not recorded; it closes the list. */
export const NO_RELEASE = "none"

/**
 * The section a release is filed under: its month as yyyy-mm, its year where only the year is known, or "none". Read
 * as text, a later key sorts after an earlier one, and a year after its own months.
 */
export function releaseSection(release: Release | null | undefined) {
  if (!release) return NO_RELEASE
  return release.datePrecision === "YEAR" ? release.releasedOn.slice(0, 4) : release.releasedOn.slice(0, 7)
}

/** The year a section belongs to, or "none". */
export const sectionYear = (key: string) => (key === NO_RELEASE ? NO_RELEASE : key.slice(0, 4))

/** A month of the release view by name ("November 2026" in English), a year alone, or "no date yet". */
export function releaseSectionName(key: string, text: LocaleText, locale: string) {
  if (key === NO_RELEASE) return text("Chưa rõ ngày ra mắt", "Release date not known yet")
  const [year, month] = key.split("-")
  if (!month) return text(`Năm ${year}, chưa rõ tháng`, `${year}, month not known`)
  // vi-only: the other languages name the month as their calendar does.
  if (isVietnameseLocale(locale)) return `Tháng ${Number(month)}/${year}`
  return writtenDate(`${key}-01`, locale, { month: "long", year: "numeric" })
}

const DAY = { day: "2-digit", month: "2-digit", year: "numeric" } as const

const writtenDate = (day: string, locale: string, options: Intl.DateTimeFormatOptions = DAY) =>
  // Thai counts the years of the Buddhist calendar unless told not to.
  new Intl.DateTimeFormat(locale, { ...options, calendar: "gregory", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  )

/**
 * When something came out, as a link to it says: in the date order of the page's language, because anyone may read the
 * link. The pages follow the reader's own choice instead (components/release-names).
 */
export const sharedReleaseName = (release: Release, text: LocaleText, locale: string) =>
  release.datePrecision === "DAY"
    ? writtenDate(release.releasedOn, locale)
    : releaseSectionName(releaseSection(release), text, locale)

/** Newest section first, a year after its months, the skins with no date last. */
function newerFirst(a: string, b: string) {
  if (a === b) return 0
  if (a === NO_RELEASE) return 1
  if (b === NO_RELEASE) return -1
  const year = sectionYear(b).localeCompare(sectionYear(a))
  if (year) return year
  // In one year a month comes before the year whose month is unknown.
  if (a.length !== b.length) return a.length > b.length ? -1 : 1
  return b.localeCompare(a)
}

/** Two releases newer first: by section (a year-only date after its year's months), then by day within a month. */
export function newerRelease(a: Release, b: Release) {
  return newerFirst(releaseSection(a), releaseSection(b)) || b.releasedOn.localeCompare(a.releasedOn)
}

/** Skins newest first by month; within a month the finest rank first, then heroes A–Z. */
export function byRelease(skins: readonly SkinEntry[], locale: string) {
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  return [...skins].sort(
    (a, b) =>
      newerFirst(releaseSection(a.release), releaseSection(b.release)) ||
      skinStanding(a) - skinStanding(b) ||
      compare(a.heroName, b.heroName) ||
      compare(a.name, b.name) ||
      compare(a.skinKey, b.skinKey),
  )
}

/** Every skin in sections of one month, newest first; those with no recorded date close the list. */
export function skinsByRelease(skins: readonly SkinEntry[], locale: string) {
  const sections: { key: string; items: SkinEntry[] }[] = []
  for (const skin of byRelease(skins, locale)) {
    const key = releaseSection(skin.release)
    const last = sections.at(-1)
    if (last?.key === key) last.items.push(skin)
    else sections.push({ key, items: [skin] })
  }
  return sections
}

/**
 * The skins of the latest months that brought any, newest first: at least `least` of them where the latest month
 * brought fewer, and never more than `most`.
 */
export function recentSkins(skins: readonly SkinEntry[], locale: string, least = 6, most = 16) {
  const dated = byRelease(
    skins.filter((skin) => skin.release && skin.release.datePrecision !== "YEAR"),
    locale,
  )
  const shown: SkinEntry[] = []
  let month = ""
  for (const skin of dated) {
    const key = releaseSection(skin.release)
    if (key !== month && shown.length >= least) break
    month = key
    shown.push(skin)
    if (shown.length >= most) break
  }
  return shown
}

/** The years a list holds, newest first, with how many skins each holds; "none" last when some have no date. */
export function releaseYears(counts: ReadonlyMap<string, number>) {
  const years = new Map<string, number>()
  for (const [key, count] of counts) years.set(sectionYear(key), (years.get(sectionYear(key)) ?? 0) + count)
  return new Map([...years].sort(([a], [b]) => newerFirst(a, b)))
}

/** The first section of a year in a list in order, where a jump to that year lands. */
export function firstSectionOf(year: string, keys: readonly string[]) {
  return keys.find((key) => sectionYear(key) === year)
}
