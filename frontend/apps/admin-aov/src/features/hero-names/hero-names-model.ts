import type { EntityReference, RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import { normalizeHeroAliases } from "@/features/terminology/hero-aliases"
import { matchesQuery, normalize } from "@/lib/text"

export type NameColumnKey = "TW" | "TH" | "ID" | "VI" | "EN"

/**
 * What the sheet writes of a hero (ADR-082). The Vietnamese and English names themselves belong to the hero's profile,
 * so only what else the hero is called there is written here; the other markets give a whole name.
 */
export const NAME_COLUMNS: readonly {
  key: NameColumnKey
  locale: string
  label: string
  /** A market has one name; a language of the Wiki has any number of other names. */
  holds: "name" | "aliases"
}[] = [
  { key: "TW", locale: "zh-TW", label: "Đài Loan", holds: "name" },
  { key: "TH", locale: "th-TH", label: "Thái Lan", holds: "name" },
  { key: "ID", locale: "id-ID", label: "Indonesia", holds: "name" },
  { key: "VI", locale: "vi-VN", label: "Tên khác, tiếng Việt", holds: "aliases" },
  { key: "EN", locale: "en-US", label: "Tên khác, tiếng Anh", holds: "aliases" },
]
const COLUMN = new Map(NAME_COLUMNS.map((column) => [column.key, column]))

export type HeroNameTexts = Record<NameColumnKey, string>

export interface HeroNameRow {
  id: string
  /** The hero as its profile names it, with its picture. */
  hero: EntityReference
  name: string
  /** The English name of the profile, when it is another one. */
  english: string | null
  saved: HeroNameTexts
}

/** Names typed and not saved yet, by hero and column. */
export type HeroNameEdits = ReadonlyMap<string, Partial<HeroNameTexts>>

/** Two spellings of one name, such as Azzen’Ka and Azzen'Ka, are not two names. */
const sameSpelling = (one: string, other: string) => {
  const letters = (name: string) => normalize(name).replace(/[^\p{L}\p{N}]/gu, "")
  return letters(one) === letters(other)
}

const textIn = (entity: EntityReference | undefined, locale: string) =>
  entity?.translations.find((text) => text.locale === locale)

const words = (names: readonly string[]) => names.join(", ")
const splitNames = (text: string) => normalizeHeroAliases(text.split(","))

/** Two texts that save the same names: spaces and repeated names do not count. */
export const sameNames = (one: string, other: string) => words(splitNames(one)) === words(splitNames(other))

/** One row for each hero of the catalog, by its Vietnamese name. */
export function heroNameRows(heroes: readonly EntityReference[], settings: RichTextSettings): HeroNameRow[] {
  const stored = new Map(settings.entities.filter(({ kind }) => kind === "hero").map((entity) => [entity.id, entity]))
  return heroes
    .filter(({ kind }) => kind === "hero")
    .flatMap((hero) => {
      const name = (textIn(hero, "vi-VN") ?? hero.translations[0])?.name
      if (!name) return []
      const english = textIn(hero, "en-US")?.name
      const saved = Object.fromEntries(
        NAME_COLUMNS.map(({ key, locale, holds }) => {
          const text = textIn(stored.get(hero.id), locale)
          return [key, (holds === "name" ? text?.name : text && words(text.aliases)) ?? ""]
        }),
      ) as HeroNameTexts
      return [{ id: hero.id, hero, name, english: english && !sameSpelling(english, name) ? english : null, saved }]
    })
    .sort((a, b) => a.name.localeCompare(b.name, "vi"))
}

export const shownText = (row: HeroNameRow, edits: HeroNameEdits, column: NameColumnKey) =>
  edits.get(row.id)?.[column] ?? row.saved[column]

/** The rows a search keeps, by any name of the hero, and only those with nothing in `lacking` when it is given. */
export function listedRows(rows: readonly HeroNameRow[], query: string, lacking: NameColumnKey | null) {
  return rows.filter(
    (row) =>
      (!lacking || !row.saved[lacking]) && matchesQuery(query, row.name, row.english, ...Object.values(row.saved)),
  )
}

/** Keeps what was typed in one box; what is saved already is no edit. */
export function withEdit(edits: HeroNameEdits, row: HeroNameRow, column: NameColumnKey, text: string): HeroNameEdits {
  const next = new Map(edits)
  const { [column]: _, ...others } = next.get(row.id) ?? {}
  const own: Partial<HeroNameTexts> = sameNames(text, row.saved[column]) ? others : { ...others, [column]: text }
  if (Object.keys(own).length) next.set(row.id, own)
  else next.delete(row.id)
  return next
}

export const editCount = (edits: HeroNameEdits) =>
  [...edits.values()].reduce((count, own) => count + Object.keys(own).length, 0)

/** The reference settings with the typed names in them; everything else an entry holds stays as it is. */
export function withHeroNames(
  settings: RichTextSettings,
  heroes: readonly EntityReference[],
  edits: HeroNameEdits,
): RichTextSettings {
  const canonical = new Map(heroes.filter(({ kind }) => kind === "hero").map((hero) => [hero.id, hero]))
  const entities = new Map(settings.entities.map((entity) => [`${entity.kind}:${entity.id}`, entity]))
  for (const [id, own] of edits) {
    const key = `hero:${id}`
    const current = entities.get(key) ?? { id, kind: "hero" as const, translations: [] }
    const translations = new Map(current.translations.map((text) => [text.locale, text]))
    for (const [column, typed] of Object.entries(own) as [NameColumnKey, string][]) {
      const { locale, holds } = COLUMN.get(column)!
      const before = translations.get(locale)
      if (holds === "name") {
        const name = typed.normalize("NFC").trim()
        if (name) translations.set(locale, { description: "", ...before, locale, name, aliases: before?.aliases ?? [] })
        else translations.delete(locale)
        continue
      }
      const aliases = splitNames(typed)
      const name = before?.name ?? textIn(canonical.get(id), locale)?.name
      if (!name) continue
      if (aliases.length || before?.description)
        translations.set(locale, { description: "", ...before, locale, name, aliases })
      else translations.delete(locale)
    }
    if (translations.size) entities.set(key, { ...current, translations: [...translations.values()] })
    else entities.delete(key)
  }
  return { ...settings, entities: [...entities.values()] }
}
