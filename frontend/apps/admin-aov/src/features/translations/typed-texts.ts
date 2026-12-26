import {
  fieldName,
  isMissing,
  modeDocument,
  type CoverageEntry,
  type CoverageField,
  type TranslationArea,
  type TranslationCoverage,
} from "./translation-model"

/** A translation typed here and not saved yet. */
export interface TypedText {
  entry: CoverageEntry
  locale: string
  field: string
  text: string
  /** The name of a skin in another language that `text` was made from, when no official one exists in this language. */
  translatedFrom?: string
}
export type TypedTexts = ReadonlyMap<string, TypedText>

export const textKey = (entry: CoverageEntry, locale: string, field: string) =>
  [locale, entry.area, entry.ownerId, entry.partKey ?? "", field].join("|")

/** Typed on one line, so Enter goes to the next box; the rest are paragraphs with colours and references. */
const SHORT_FIELDS = new Set([
  "name",
  "title",
  "acquisitionNote",
  "variantCondition",
  "group",
  "label",
  "playersLabel",
  "section",
  "tags",
  "valueLabel",
])
export const isShort = (field: string) => SHORT_FIELDS.has(fieldName(field))

/** The words of effects belong to numbers of their own, so they are written on the page of the entry. */
export const isTypedHere = (field: string) => field !== "effects"

const VIETNAMESE_LETTERS = /[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i

/** Whether a text is still the Vietnamese one, which a reader of another language cannot read. */
export const isCopy = (text: string, source: string) =>
  text.trim() === source.trim() && VIETNAMESE_LETTERS.test(source.normalize("NFC"))

/** Whether a name is written alike in every language, such as that of a hero. */
export const readsAlike = (source: string) => !VIETNAMESE_LETTERS.test(source.normalize("NFC"))

/** Text the server asks for beside any other text of the entry in the same language; a mode takes each on its own. */
const needed = (area: TranslationArea) =>
  area === "HERO_SKILL" ? ["name", "description"] : area === "GAME_MODE" ? [] : ["name"]

const has = (typed: TypedTexts, entry: CoverageEntry, locale: string, field: CoverageField) =>
  !isMissing(field, locale) || field.copied.includes(locale) || typed.has(textKey(entry, locale, field.key))

/** The fields that must be written before what was typed for the entry can be saved. */
export const lackingFields = (entry: CoverageEntry, locale: string, typed: TypedTexts) =>
  entry.fields.filter((field) => needed(entry.area).includes(field.key) && !has(typed, entry, locale, field))

/** The skills of each hero, for the profile that waits for them. */
export const skillsByHero = (entries: readonly CoverageEntry[]) => {
  const skills = new Map<string, CoverageEntry[]>()
  for (const entry of entries)
    if (entry.area === "HERO_SKILL") skills.set(entry.ownerId, [...(skills.get(entry.ownerId) ?? []), entry])
  return skills
}

/**
 * A profile can be read in a language only once every skill of the hero can, so its translation waits for theirs. Says
 * how many skills are still to write.
 */
export function skillsToWrite(
  entry: CoverageEntry,
  locale: string,
  typed: TypedTexts,
  skills: ReadonlyMap<string, CoverageEntry[]>,
) {
  if (entry.area !== "HERO_PROFILE") return 0
  return (skills.get(entry.ownerId) ?? []).filter((skill) => lackingFields(skill, locale, typed).length).length
}

/** What can be saved now, and how many typed texts wait for another one of their entry. */
export function readyTexts(typed: TypedTexts, skills: ReadonlyMap<string, CoverageEntry[]>) {
  const all = [...typed.values()]
  const ready = all.filter(
    ({ entry, locale, field, text }) =>
      !isCopy(text, entry.fields.find(({ key }) => key === field)?.source ?? "") &&
      !lackingFields(entry, locale, typed).length &&
      !skillsToWrite(entry, locale, typed, skills),
  )
  return { ready, waiting: all.length - ready.length }
}

/**
 * The texts one version or document holds: a hero's, those of an armory entry, of a mode, its guide or its map, or all
 * the terms together.
 */
export interface OwnerTexts {
  area: TranslationArea
  ownerId: string
  texts: TypedText[]
}

const HERO_AREAS: readonly TranslationArea[] = ["HERO_PROFILE", "HERO_SKILL", "HERO_SKIN"]
export const isHeroArea = (area: TranslationArea) => HERO_AREAS.includes(area)

export function byOwner(texts: readonly TypedText[]): OwnerTexts[] {
  const owners = new Map<string, OwnerTexts>()
  for (const typed of texts) {
    const { area, ownerId } = typed.entry
    const key =
      area === "TERM"
        ? area
        : isHeroArea(area)
          ? `HERO|${ownerId}`
          : area === "GAME_MODE"
            ? `${area}|${ownerId}|${modeDocument(typed.entry)}`
            : `${area}|${ownerId}`
    const owner = owners.get(key) ?? { area, ownerId, texts: [] }
    owner.texts.push(typed)
    owners.set(key, owner)
  }
  return [...owners.values()]
}

/** The coverage once these texts are published, so the list moves on without being read again. */
export function withWritten(coverage: TranslationCoverage, texts: readonly TypedText[]): TranslationCoverage {
  const written = new Set(texts.map(({ entry, locale, field }) => textKey(entry, locale, field)))
  const locales = [...new Set(texts.map(({ locale }) => locale))]
  return {
    locales: [...new Set([...coverage.locales, ...locales])],
    entries: coverage.entries.map((entry) => {
      const added = (field: CoverageField) => locales.filter((locale) => written.has(textKey(entry, locale, field.key)))
      if (!entry.fields.some((field) => added(field).length)) return entry
      return {
        ...entry,
        fields: entry.fields.map((field) => ({
          ...field,
          written: [...new Set([...field.written, ...added(field)])],
          copied: field.copied.filter((locale) => !added(field).includes(locale)),
        })),
      }
    }),
  }
}
