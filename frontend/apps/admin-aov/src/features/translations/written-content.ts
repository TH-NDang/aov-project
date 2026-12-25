import type { RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import type { ModeTranslations } from "@aov/ui/lib/game-mode"
import type { WarehouseContent, WarehouseTranslation } from "@aov/ui/lib/warehouse-content"
import type { Content, HeroNotes, Section } from "@/lib/hero-types"
import type { TypedText } from "./typed-texts"

/** The texts of one entry in one language, by field. */
interface LocaleTexts {
  partKey: string | null
  locale: string
  fields: Record<string, string>
  translatedFrom?: string
}

function byLocale(texts: readonly TypedText[]): LocaleTexts[] {
  const groups = new Map<string, LocaleTexts>()
  for (const { entry, locale, field, text, translatedFrom } of texts) {
    const key = `${entry.area}|${entry.partKey ?? entry.ownerCode}|${locale}`
    const group = groups.get(key) ?? { partKey: entry.partKey, locale, fields: {} }
    group.fields[field] = text.trim()
    group.translatedFrom ??= translatedFrom
    groups.set(key, group)
  }
  return [...groups.values()]
}

/** Puts texts into the row of a language, adding the row when the language is new to the entry. */
export function withLocale<T extends { locale: string }>(
  rows: readonly T[],
  locale: string,
  fields: object,
  blank: object,
) {
  const known = rows.some((row) => row.locale === locale)
  return known
    ? rows.map((row) => (row.locale === locale ? { ...row, ...fields } : row))
    : [...rows, { ...blank, locale, ...fields } as unknown as T]
}

const missingPart = () => new Error("Mục này không còn trong bản mới nhất. Tải lại trang.")

/** Puts the texts of the parts of an owner, such as its skins, into those parts. */
function withParts<P>(
  parts: readonly P[],
  texts: readonly TypedText[],
  keyOf: (part: P) => string,
  put: (part: P, text: LocaleTexts) => P,
) {
  const next = [...parts]
  for (const text of byLocale(texts)) {
    const index = next.findIndex((part) => keyOf(part) === text.partKey)
    if (index < 0) throw missingPart()
    next[index] = put(next[index]!, text)
  }
  return next
}

const NOTE_FIELDS = ["strengths", "weaknesses", "counterTips"] as const
const isNote = (field: string) => (NOTE_FIELDS as readonly string[]).includes(field)

/** The sections of a hero with the texts in them, only those that change, and the notes, which are saved apart. */
export function heroSections(content: Content, texts: readonly TypedText[]) {
  const of = (area: string) => texts.filter(({ entry }) => entry.area === area)
  const sections: { section: Section; content: NonNullable<Content[Section]> }[] = []

  const skins = of("HERO_SKIN")
  if (skins.length) {
    if (!content.SKINS) throw missingPart()
    const put = withParts(
      content.SKINS.skins,
      skins,
      (skin) => skin.skinKey,
      (skin, { locale, fields, translatedFrom }) => ({
        ...skin,
        translations: withLocale(
          skin.translations,
          locale,
          { ...fields, ...(translatedFrom && { translatedFrom }) },
          { name: "", description: null, acquisitionNote: null },
        ),
      }),
    )
    sections.push({ section: "SKINS", content: { ...content.SKINS, skins: put } })
  }

  const skills = of("HERO_SKILL")
  if (skills.length) {
    if (!content.SKILLS) throw missingPart()
    const put = withParts(
      content.SKILLS.skills,
      skills,
      (skill) => skill.skillKey,
      (skill, { locale, fields: { variantCondition, ...fields } }) => ({
        ...skill,
        translations: withLocale(
          skill.translations,
          locale,
          { ...fields, ...(variantCondition && { condition: variantCondition }) },
          { name: "", description: "", summary: null, condition: null },
        ),
      }),
    )
    sections.push({ section: "SKILLS", content: { ...content.SKILLS, skills: put } })
  }

  const profile = of("HERO_PROFILE")
  if (profile.length && !content.PROFILE) throw missingPart()
  const words = profile.filter(({ field }) => !isNote(field))
  if (words.length && content.PROFILE) {
    let { translations } = content.PROFILE
    for (const { locale, fields } of byLocale(words))
      translations = withLocale(translations, locale, fields, { name: "", title: null, summary: null, lore: null })
    sections.push({ section: "PROFILE", content: { ...content.PROFILE, translations } })
  }

  const notes = byLocale(profile.filter(({ field }) => isNote(field))).map(({ locale, fields }) => {
    const row = content.PROFILE?.translations.find((text) => text.locale === locale)
    const kept = Object.fromEntries(NOTE_FIELDS.map((field) => [field, row?.[field] ?? null]))
    return { locale, notes: { ...kept, ...fields } as HeroNotes }
  })
  return { sections, notes }
}

type SpellState = { key: string; translations: WarehouseTranslation[] }

/** An armory entry with the texts in it: its own, and those of a spell's targets. */
export function armoryContent<C extends WarehouseContent>(content: C, texts: readonly TypedText[]): C {
  const put = (rows: WarehouseTranslation[], { locale, fields }: LocaleTexts) =>
    withLocale(rows, locale, fields, { name: "", summary: null, description: null })
  let { translations } = content
  for (const text of byLocale(texts.filter(({ entry }) => !entry.partKey))) translations = put(translations, text)

  const targets = texts.filter(({ entry }) => entry.partKey)
  if (!targets.length) return { ...content, translations }
  const states = withParts(
    (content as C & { states?: SpellState[] }).states ?? [],
    targets,
    (state) => state.key,
    (state, text) => ({ ...state, translations: put(state.translations, text) }),
  )
  return { ...content, translations, states }
}

const holds = (value: unknown, text: string): boolean =>
  typeof value === "string"
    ? value.trim() === text
    : !!value && typeof value === "object" && Object.values(value).some((part) => holds(part, text))

/** A mode, its guide or its map with the texts in it, each beside the Vietnamese text it says in another language. */
export function modeContent<C extends { translations?: ModeTranslations }>(content: C, texts: readonly TypedText[]): C {
  const translations = { ...content.translations }
  for (const { entry, locale, field, text } of texts) {
    const source = entry.fields.find(({ key }) => key === field)?.source ?? ""
    if (!holds({ ...content, translations: undefined }, source)) throw missingPart()
    translations[source] = { ...translations[source], [locale]: text.trim() }
  }
  return { ...content, translations }
}

/** The shared terms with the texts in them. */
export function termSettings(settings: RichTextSettings, texts: readonly TypedText[]): RichTextSettings {
  const entities = [...settings.entities]
  for (const { entry } of texts)
    if (!entities.some(({ kind, id }) => kind === "term" && id === entry.ownerCode)) throw missingPart()
  return {
    ...settings,
    entities: entities.map((entity) => {
      const own = texts.filter(({ entry }) => entity.kind === "term" && entry.ownerCode === entity.id)
      let { translations } = entity
      for (const { locale, fields } of byLocale(own))
        translations = withLocale(translations, locale, fields, { name: "", description: "", aliases: [] })
      return own.length ? { ...entity, translations } : entity
    }),
  }
}
