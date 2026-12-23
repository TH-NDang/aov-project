import { DEFAULT_LOCALE, ENGLISH_LOCALE, pickTranslation } from "@aov/ui/lib/translation-fallback"
import type { HeroPublishReadiness, ReleaseDate } from "@/lib/api/publishing-api"
import { matchesQuery } from "@/lib/text"
import { isCopy } from "@/features/translations/typed-texts"

/** Every published skin with what an editor fills in for it, as the server reads it in one go. */
export interface SkinSheet {
  skins: {
    heroId: string
    skinKey: string
    rarityCode?: string | null
    names: { locale: string; name: string }[]
    headUrl?: string | null
  }[]
  badges: { code: string; name: string; iconUrl?: string | null }[]
}

export interface SkinBadge {
  code: string
  name: string
  icon?: string | null
}

/** A line of the sheet: a skin, or the hero or form wearing it, which has a release date and nothing else here. */
export interface SheetRow {
  key: string
  heroId: string
  /** None for a hero or a form. */
  skinKey: string | null
  title: string
  /** The hero it belongs to; for a hero, its own name. */
  heroName: string
  face?: string | null
  badge?: SkinBadge
  english?: string
  release?: ReleaseDate
}

/** A hero with its skins. A hero with forms (ADR-024) is dated form by form. */
export interface SheetGroup {
  id: string
  name: string
  face?: string | null
  heroes: SheetRow[]
  skins: SheetRow[]
}

export type SheetView = "date" | "wait" | "english" | "badge" | "all"

export const SHEET_VIEWS: readonly { value: SheetView; label: string }[] = [
  { value: "date", label: "Chưa có ngày" },
  { value: "wait", label: "Chờ duyệt ngày" },
  { value: "english", label: "Chưa có tên Anh" },
  { value: "badge", label: "Chưa có bậc" },
  { value: "all", label: "Tất cả" },
]

type Hero = Pick<HeroPublishReadiness, "id" | "code" | "names" | "headUrl" | "holderId" | "formIds"> & {
  revisions: readonly { state: string }[]
}

export const rowKey = (heroId: string, skinKey?: string | null) => (skinKey ? `${heroId}:${skinKey}` : heroId)

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "vi", { sensitivity: "base" })

/**
 * Every published hero in name order with its skins, then what has a recorded release but is not on the Wiki, so
 * nothing recorded escapes review.
 */
export function sheetGroups(heroes: readonly Hero[], sheet: SkinSheet, releases: readonly ReleaseDate[]): SheetGroup[] {
  const recorded = new Map(releases.map((release) => [rowKey(release.heroId, release.skinKey), release]))
  const badges = new Map(
    sheet.badges.map(({ code, name, iconUrl }): [string, SkinBadge] => [code, { code, name, icon: iconUrl }]),
  )
  const byId = new Map(heroes.map((hero) => [hero.id, hero]))
  const nameOf = (hero: Hero) => pickTranslation(hero.names, DEFAULT_LOCALE)?.name ?? hero.code
  const groups = new Map<string, SheetGroup>()
  const groupOf = (heroId: string) => {
    const hero = byId.get(heroId)
    const holder = (hero?.holderId && byId.get(hero.holderId)) || hero
    const id = holder?.id ?? heroId
    let group = groups.get(id)
    if (!group) {
      const name = holder ? nameOf(holder) : heroId.slice(0, 8)
      groups.set(id, (group = { id, name, face: holder?.headUrl ?? hero?.headUrl, heroes: [], skins: [] }))
    }
    return group
  }
  const addHero = (heroId: string) => {
    const hero = byId.get(heroId)
    const group = groupOf(heroId)
    const key = rowKey(heroId)
    group.heroes.push({
      key,
      heroId,
      skinKey: null,
      title: hero ? nameOf(hero) : group.name,
      heroName: group.name,
      face: hero?.headUrl ?? group.face,
      release: recorded.get(key),
    })
    recorded.delete(key)
  }

  for (const hero of heroes)
    for (const id of hero.formIds?.length ? hero.formIds : hero.holderId ? [] : [hero.id])
      if (byId.get(id)?.revisions.some(({ state }) => state === "PUBLISHED")) addHero(id)
  for (const skin of sheet.skins) {
    const group = groupOf(skin.heroId)
    const key = rowKey(skin.heroId, skin.skinKey)
    group.skins.push({
      key,
      heroId: skin.heroId,
      skinKey: skin.skinKey,
      title: pickTranslation(skin.names, DEFAULT_LOCALE)?.name ?? skin.skinKey,
      heroName: group.name,
      face: skin.headUrl,
      badge: skin.rarityCode
        ? (badges.get(skin.rarityCode) ?? { code: skin.rarityCode, name: "Chưa đặt tên" })
        : undefined,
      english: skin.names.find(({ locale }) => locale === ENGLISH_LOCALE)?.name,
      release: recorded.get(key),
    })
    recorded.delete(key)
  }
  for (const [key, release] of recorded) {
    const { heroId, skinKey } = release
    const group = groupOf(heroId)
    if (skinKey) group.skins.push({ key, heroId, skinKey, title: skinKey, heroName: group.name, release })
    else addHero(heroId)
  }
  return [...groups.values()].sort(byName)
}

export const groupRows = (group: SheetGroup) => [...group.heroes, ...group.skins]

export const waitsForReview = (row: SheetRow) => !!row.release && !row.release.reviewedAt

const BELONGS: Record<SheetView, (row: SheetRow) => boolean> = {
  date: (row) => !row.release,
  wait: waitsForReview,
  // A Vietnamese name repeated in English is a name still to translate.
  english: (row) => !!row.skinKey && (!row.english || isCopy(row.english, row.title)),
  badge: (row) => !!row.skinKey && !row.badge,
  all: () => true,
}

const matches = (row: SheetRow, query: string) =>
  matchesQuery(query, row.title, row.heroName, row.badge?.name, row.english)

/** The heroes with something to do in a view, each with only the lines the view is about. */
export function groupsInView(groups: readonly SheetGroup[], view: SheetView, query: string): SheetGroup[] {
  const shown = (row: SheetRow) => BELONGS[view](row) && matches(row, query)
  return groups
    .map((group) => ({ ...group, heroes: group.heroes.filter(shown), skins: group.skins.filter(shown) }))
    .filter((group) => group.heroes.length || group.skins.length)
}

/** How many lines each view holds under the search. */
export function viewCounts(groups: readonly SheetGroup[], query: string): Record<SheetView, number> {
  const rows = groups.flatMap(groupRows).filter((row) => matches(row, query))
  const count = (view: SheetView) => rows.filter(BELONGS[view]).length
  return {
    date: count("date"),
    wait: count("wait"),
    english: count("english"),
    badge: count("badge"),
    all: rows.filter((row) => row.skinKey).length,
  }
}

/** The page where the line can be edited in full: the hero's overview, or its skins at the skin. */
export const editorPath = ({ heroId, skinKey }: Pick<SheetRow, "heroId" | "skinKey">) =>
  `/hero/${encodeURIComponent(heroId)}${skinKey ? `?tab=skins&skin=${encodeURIComponent(skinKey)}` : ""}`

/** The English name of each Vietnamese one, because skins of a series share it. */
export function knownEnglish(groups: readonly SheetGroup[]) {
  const names = new Map<string, string>()
  for (const { skins } of groups)
    for (const { title, english } of skins)
      if (english && !isCopy(english, title) && !names.has(title)) names.set(title, english)
  return names
}
