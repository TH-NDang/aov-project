import type { ReleaseDate } from "@/lib/api/publishing-api"
import { matchesQuery } from "@/lib/text"

/** A hero as the public catalog lists it; a hero with forms (ADR-024) is dated form by form. */
export interface CatalogHero {
  id: string
  code: string
  name: string
  head?: string
  forms: { id: string; code: string; name: string; head?: string }[]
}

/** A published skin with its hero, as the public skin library lists it. */
export interface CatalogSkin {
  heroId: string
  heroName: string
  skinKey: string
  name: string
  badge?: string
  head?: string
}

/** One hero, form or skin of the market with its recorded release, if any. */
export interface ReleaseRow {
  key: string
  heroId: string
  skinKey: string | null
  /** The hero's, form's or skin's own name. */
  title: string
  /** The hero it belongs to; for a hero, its own name. */
  heroName: string
  face?: string
  badge?: string
  release?: ReleaseDate
}

/** Where a row stands: its date waits for an editor's check, was checked, or is still unknown. */
export type ReleaseState = "pending" | "reviewed" | "missing"
export type ReleaseSubject = "all" | "hero" | "skin"

export const releaseStates: { value: ReleaseState; label: string }[] = [
  { value: "pending", label: "Chờ duyệt" },
  { value: "reviewed", label: "Đã duyệt" },
  { value: "missing", label: "Chưa có ngày" },
]

export const releaseSubjects: { value: ReleaseSubject; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "hero", label: "Tướng" },
  { value: "skin", label: "Trang phục" },
]

const rowKey = (heroId: string, skinKey: string | null) => (skinKey ? `${heroId}:${skinKey}` : heroId)

const byName = (a: string, b: string) => a.localeCompare(b, "vi", { sensitivity: "base" })

/**
 * Every hero (each form of a hero with forms) and every skin of the catalog with its release, then the releases whose
 * hero or skin the catalog does not show, so nothing recorded escapes review. Heroes come in name order, each one's
 * own date before its skins.
 */
export function releaseRows(
  heroes: readonly CatalogHero[],
  skins: readonly CatalogSkin[],
  releases: readonly ReleaseDate[],
): ReleaseRow[] {
  const recorded = new Map(releases.map((release) => [rowKey(release.heroId, release.skinKey ?? null), release]))
  const heroNames = new Map<string, string>()
  const holders = new Map<string, string>()
  const groups = new Map<string, { name: string; rows: ReleaseRow[] }>()
  const groupOf = (id: string, name: string) => {
    let group = groups.get(id)
    if (!group) groups.set(id, (group = { name, rows: [] }))
    return group
  }

  for (const hero of heroes) {
    const dated = hero.forms.length ? hero.forms : [{ id: hero.id, code: hero.code, name: hero.name, head: hero.head }]
    const group = groupOf(hero.id, hero.name)
    for (const form of dated) {
      heroNames.set(form.id, hero.name)
      holders.set(form.id, hero.id)
      group.rows.push({
        key: rowKey(form.id, null),
        heroId: form.id,
        skinKey: null,
        title: form.name,
        heroName: hero.name,
        face: form.head ?? hero.head,
        release: recorded.get(rowKey(form.id, null)),
      })
    }
  }
  const skinRows = [...skins].sort((a, b) => byName(a.name, b.name))
  for (const skin of skinRows) {
    const key = rowKey(skin.heroId, skin.skinKey)
    const heroName = heroNames.get(skin.heroId) ?? skin.heroName
    groupOf(holders.get(skin.heroId) ?? skin.heroId, heroName).rows.push({
      key,
      heroId: skin.heroId,
      skinKey: skin.skinKey,
      title: skin.name,
      heroName,
      face: skin.head,
      badge: skin.badge,
      release: recorded.get(key),
    })
  }

  const listed = new Set([...groups.values()].flatMap((group) => group.rows.map((row) => row.key)))
  for (const release of releases) {
    const key = rowKey(release.heroId, release.skinKey ?? null)
    if (listed.has(key)) continue
    const heroName = heroNames.get(release.heroId) ?? release.heroId.slice(0, 8)
    groupOf(release.heroId, heroName).rows.push({
      key,
      heroId: release.heroId,
      skinKey: release.skinKey ?? null,
      title: release.skinKey ?? heroName,
      heroName,
      release,
    })
  }

  return [...groups.values()].sort((a, b) => byName(a.name, b.name)).flatMap((group) => group.rows)
}

export const releaseState = (row: ReleaseRow): ReleaseState =>
  !row.release ? "missing" : row.release.reviewedAt ? "reviewed" : "pending"

const matchesSubject = (row: ReleaseRow, subject: ReleaseSubject) =>
  subject === "all" || (subject === "hero") === (row.skinKey === null)

/** The rows of one state, one subject and the search; the search reads the name, the hero and the badge. */
export function filterReleaseRows(
  rows: readonly ReleaseRow[],
  state: ReleaseState,
  subject: ReleaseSubject,
  query: string,
) {
  return rows.filter(
    (row) =>
      releaseState(row) === state &&
      matchesSubject(row, subject) &&
      matchesQuery(query, row.title, row.heroName, row.badge),
  )
}

/** How many rows each state holds under the subject and the search, for the counts on the state tabs. */
export function releaseCounts(rows: readonly ReleaseRow[], subject: ReleaseSubject, query: string) {
  const counts: Record<ReleaseState, number> = { pending: 0, reviewed: 0, missing: 0 }
  for (const row of rows)
    if (matchesSubject(row, subject) && matchesQuery(query, row.title, row.heroName, row.badge))
      counts[releaseState(row)]++
  return counts
}

/** The Admin page where a row's date is also edited: the hero's overview, or its skins on the skin. */
export const releaseEditorPath = (row: Pick<ReleaseRow, "heroId" | "skinKey">) =>
  row.skinKey
    ? `/hero/${encodeURIComponent(row.heroId)}?tab=skins&skin=${encodeURIComponent(row.skinKey)}`
    : `/hero/${encodeURIComponent(row.heroId)}`
