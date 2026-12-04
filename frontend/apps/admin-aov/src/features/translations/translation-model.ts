import type { GameIconName } from "@aov/ui/components/game-icons"
import { matchesQuery } from "@/lib/text"

export type TranslationArea =
  "HERO_PROFILE" | "HERO_SKILL" | "HERO_SKIN" | "ITEM" | "ARCANA" | "ENCHANTMENT" | "SPELL" | "TERM"

export interface CoverageField {
  key: string
  /** The locales with text of their own, Vietnamese included. */
  written: string[]
  /** The locales whose text repeats the Vietnamese word for word: still to translate. */
  copied: string[]
}

export interface CoverageEntry {
  area: TranslationArea
  ownerId: string
  ownerCode: string
  /** The skill, skin or spell target this entry is; null for the owner itself. */
  partKey: string | null
  name: string
  revisionId: string | null
  fields: CoverageField[]
}

export interface TranslationCoverage {
  locales: string[]
  entries: CoverageEntry[]
}

export const TRANSLATION_AREAS: readonly {
  key: TranslationArea
  label: string
  group: "hero" | "armory" | "glossary"
  icon: GameIconName
}[] = [
  { key: "HERO_PROFILE", label: "Hồ sơ tướng", group: "hero", icon: "samurai-helmet" },
  { key: "HERO_SKILL", label: "Kỹ năng", group: "hero", icon: "skills" },
  { key: "HERO_SKIN", label: "Trang phục", group: "hero", icon: "robe" },
  { key: "ITEM", label: "Trang bị", group: "armory", icon: "battle-gear" },
  { key: "ARCANA", label: "Bảng ngọc", group: "armory", icon: "gem-pendant" },
  { key: "ENCHANTMENT", label: "Phù hiệu", group: "armory", icon: "winged-emblem" },
  { key: "SPELL", label: "Phụ trợ", group: "armory", icon: "magic-swirl" },
  { key: "TERM", label: "Thuật ngữ", group: "glossary", icon: "spell-book" },
]

export const areaOf = (key: TranslationArea) => TRANSLATION_AREAS.find((area) => area.key === key)!

export const AREA_GROUPS = { hero: "Tướng", armory: "Kho đồ", glossary: "Thuật ngữ" } as const

const FIELD_LABELS: Record<string, string> = {
  name: "Tên",
  title: "Danh hiệu",
  summary: "Tóm tắt",
  lore: "Tiểu sử",
  strengths: "Điểm mạnh",
  weaknesses: "Điểm yếu",
  counterTips: "Khắc chế",
  description: "Mô tả",
  variantCondition: "Dùng được khi",
  acquisitionNote: "Cách nhận",
  effects: "Hiệu ứng",
}

export const fieldLabel = (key: string) => FIELD_LABELS[key] ?? key

/** The languages a page lists, Vietnamese first: those Admin offers, then any other the content is written in. */
export function coverageLocales(offered: readonly string[], coverage: TranslationCoverage | undefined) {
  return [...new Set([...offered, ...(coverage?.locales ?? [])])]
}

/** A field exists once some language has text for it; then every language needs its own. */
const missingIn = (field: CoverageField, locale: string) => !field.written.includes(locale)

export interface AreaProgress {
  done: number
  total: number
}

/** How many fields of the area's entries are written in `locale`, out of those some language has. */
export function areaProgress(entries: readonly CoverageEntry[], area: TranslationArea | null, locale: string) {
  const progress: AreaProgress = { done: 0, total: 0 }
  for (const entry of entries) {
    if (area && entry.area !== area) continue
    for (const field of entry.fields) {
      progress.total++
      if (!missingIn(field, locale)) progress.done++
    }
  }
  return progress
}

/** A share as a whole percentage, rounded down so that 100 means every field: 99.6 reads 99. */
export const percent = ({ done, total }: AreaProgress) => (total === 0 ? 100 : Math.floor((done / total) * 100))

export interface MissingEntry {
  entry: CoverageEntry
  fields: { key: string; copied: boolean }[]
}

/** The entries of the area still missing a field in `locale`, each with the fields it misses, in catalog order. */
export function missingEntries(entries: readonly CoverageEntry[], area: TranslationArea | null, locale: string) {
  return entries.flatMap((entry): MissingEntry[] => {
    if (area && entry.area !== area) return []
    const fields = entry.fields
      .filter((field) => missingIn(field, locale))
      .map((field) => ({ key: field.key, copied: field.copied.includes(locale) }))
    return fields.length ? [{ entry, fields }] : []
  })
}

/** Whether the entry matches a search: its name, code or part key, ignoring case and accents. */
export const matchesEntry = (entry: CoverageEntry, query: string) =>
  matchesQuery(query, entry.name, entry.ownerCode, entry.partKey)

/** The Admin page that edits the entry, opened in `locale`. */
export function editorLink(entry: CoverageEntry, locale: string) {
  const language = encodeURIComponent(locale)
  switch (entry.area) {
    case "HERO_PROFILE":
    case "HERO_SKILL":
    case "HERO_SKIN": {
      const revision = entry.revisionId ? `revision=${entry.revisionId}&` : ""
      return `/hero/${entry.ownerId}/translations?${revision}locale=${language}`
    }
    case "ITEM":
      return `/items?item=${entry.ownerId}&language=${language}`
    case "ARCANA":
      return `/arcana?item=${entry.ownerId}&language=${language}`
    case "ENCHANTMENT":
      return `/enchantments?item=${entry.ownerId}&language=${language}`
    case "SPELL":
      return `/spells?item=${entry.ownerId}&language=${language}`
    case "TERM":
      return `/terminology?entry=${encodeURIComponent(`term:${entry.ownerCode}`)}&locale=${language}`
  }
}

/** The hero names of the profiles, by hero id, so a skill or a skin can say whose it is. */
export const heroNames = (entries: readonly CoverageEntry[]) =>
  new Map(entries.filter((entry) => entry.area === "HERO_PROFILE").map((entry) => [entry.ownerId, entry.name]))

/** What an entry belongs to: the hero of a skill or skin, the target of a spell's own text; null otherwise. */
export function entryContext(entry: CoverageEntry, heroes: ReadonlyMap<string, string>) {
  if (entry.area === "HERO_SKILL" || entry.area === "HERO_SKIN") return heroes.get(entry.ownerId) ?? entry.ownerCode
  return entry.area === "SPELL" ? entry.partKey : null
}
