import {
  entityKindLabels,
  type EntityKind,
  type EntityReference,
  type RichTextSettings,
} from "@aov/ui/lib/entity-rich-text"
import { matchesQuery } from "@/lib/text"
import { catalogLanguageWord } from "./catalog-languages"
import { normalizeHeroAliases, updateHeroAliases } from "./hero-aliases"

export type EntryText = EntityReference["translations"][number]

/** What the page changed and has not saved: what an entry becomes, or null to take its own settings away. */
export type GlossaryEdits = ReadonlyMap<string, EntityReference | null>

export const entryKey = ({ kind, id }: Pick<EntityReference, "kind" | "id">) => `${kind}:${id}`

export const isTerm = (entity: Pick<EntityReference, "kind">) => entity.kind === "term"

/** The kinds with settings of their own here. Teams, players and events are named on their own pages. */
const KINDS: readonly EntityKind[] = ["term", "hero", "item", "enchantment", "arcana", "spell"]

/** The settings with the edits in them, each entry where it was and new ones at the end. */
export function withEdits(settings: RichTextSettings, edits: GlossaryEdits): RichTextSettings {
  const left = new Map(edits)
  const entities = settings.entities.flatMap((entity) => {
    const key = entryKey(entity)
    if (!left.has(key)) return [entity]
    const edited = left.get(key)
    left.delete(key)
    return edited ? [edited] : []
  })
  return { ...settings, entities: [...entities, ...[...left.values()].filter((entity) => entity !== null)] }
}

const same = (one: string, other: string) => one.toLowerCase() === other.toLowerCase()

export const textIn = (entity: EntityReference, locale: string) =>
  entity.translations.find((text) => same(text.locale, locale))

/** The name an entry goes by: in the language read, else the one the app falls back to, else any it has. */
export const entryName = (entity: EntityReference, locale: string, fallback = locale) =>
  (textIn(entity, locale) ?? textIn(entity, fallback) ?? entity.translations[0])?.name || ""

/** The entry with its text changed in one language. A language left with nothing written is taken out. */
export function withText(entity: EntityReference, locale: string, patch: Partial<EntryText>): EntityReference {
  const text = { ...(textIn(entity, locale) ?? { locale, name: "", aliases: [], description: "" }), ...patch }
  const empty = !text.name.trim() && !text.description.trim() && !text.aliases.length
  const others = entity.translations.filter((other) => !same(other.locale, locale))
  if (empty && others.length) return { ...entity, translations: others }
  const place = entity.translations.findIndex((other) => same(other.locale, locale))
  if (place < 0) return { ...entity, translations: [...others, text] }
  return { ...entity, translations: entity.translations.map((other, index) => (index === place ? text : other)) }
}

/** A hero is named by its own page; only what else it is called is kept here. */
export function withHeroAliases(
  settings: RichTextSettings,
  canonical: EntityReference,
  locale: string,
  aliases: string[],
): EntityReference | null {
  const { entities } = updateHeroAliases(settings, canonical, [{ locale, aliases }])
  return entities.find((entity) => entryKey(entity) === entryKey(canonical)) ?? null
}

/** The entry to write a change of its look on. A hero keeps no copy of its name, which its own page may change. */
export function ownEntry(entity: EntityReference, own: EntityReference | undefined): EntityReference {
  if (entity.kind !== "hero") return entity
  return own ?? { id: entity.id, kind: "hero", translations: [{ ...entity.translations[0], aliases: [] }] }
}

export const parseAliases = (text: string) => normalizeHeroAliases(text.split(/\r?\n/))

/** Why the entry cannot be saved as it stands. */
export function entryProblem(entity: EntityReference): { locale: string; message: string } | undefined {
  for (const { locale, name, aliases } of entity.translations) {
    const language = catalogLanguageWord(locale)
    if (!name.trim()) return { locale, message: `Cần có tên ${language}.` }
    if (aliases.length > 20 || aliases.some((alias) => alias.length > 200))
      return { locale, message: `Tối đa 20 tên gọi khác ${language}, mỗi tên không quá 200 ký tự.` }
  }
  return undefined
}

interface GlossaryGroup {
  key: string
  label: string
  rows: EntityReference[]
}

/**
 * What the list shows: the terms, then the heroes and items that have settings of their own. A search looks through
 * every hero, item, enchantment, arcana and spell too, so any of them can be given another name.
 */
export function glossaryGroups(
  entities: readonly EntityReference[],
  own: ReadonlySet<string>,
  query: string,
  locale: string,
  fallback: string,
): GlossaryGroup[] {
  const group = (key: string, label: string, holds: (entity: EntityReference) => boolean): GlossaryGroup => ({
    key,
    label,
    rows: entities
      .filter(holds)
      .map((entity) => ({ entity, name: entryName(entity, locale, fallback) }))
      // A term just added has no name yet and waits at the top.
      .sort((a, b) => Number(!!a.name) - Number(!!b.name) || a.name.localeCompare(b.name, locale))
      .map(({ entity }) => entity),
  })
  const groups = query.trim()
    ? KINDS.map((kind) =>
        group(
          kind,
          entityKindLabels[kind],
          (entity) =>
            entity.kind === kind &&
            matchesQuery(query, ...entity.translations.flatMap((text) => [text.name, ...text.aliases])),
        ),
      )
    : [
        group("wiki", "Trên Wiki", (entity) => isTerm(entity) && entity.inGlossary !== false),
        group("translation", "Chỉ dùng khi dịch", (entity) => isTerm(entity) && entity.inGlossary === false),
        group("named", "Tướng, trang bị đã chỉnh", (entity) => !isTerm(entity) && own.has(entryKey(entity))),
      ]
  return groups.filter(({ rows }) => rows.length)
}
