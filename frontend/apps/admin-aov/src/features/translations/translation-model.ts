import type { GameIconName } from "@aov/ui/components/game-icons"
import { matchesQuery } from "@/lib/text"

export type TranslationArea =
  "HERO_PROFILE" | "HERO_SKILL" | "HERO_SKIN" | "ITEM" | "ARCANA" | "ENCHANTMENT" | "SPELL" | "TERM" | "GAME_MODE"

export interface CoverageField {
  key: string
  /** The text to translate from: the Vietnamese one, else that of the first locale it is written in. */
  source: string
  /** The locales with text of their own, Vietnamese included. */
  written: string[]
  /** The locales whose text repeats the Vietnamese word for word: still to translate. */
  copied: string[]
}

export interface CoverageEntry {
  area: TranslationArea
  ownerId: string
  ownerCode: string
  /** The skill, skin, spell target or part of a mode this entry is; null for the owner itself. */
  partKey: string | null
  name: string
  revisionId: string | null
  fields: CoverageField[]
}

export interface TranslationCoverage {
  locales: string[]
  entries: CoverageEntry[]
}

/** The parts of the catalogs in the order they are worked through: a hero's profile needs its skills first. */
export const TRANSLATION_AREAS: readonly { key: TranslationArea; label: string; icon: GameIconName }[] = [
  { key: "HERO_SKIN", label: "Trang phục", icon: "robe" },
  { key: "HERO_SKILL", label: "Kỹ năng", icon: "skills" },
  { key: "HERO_PROFILE", label: "Hồ sơ tướng", icon: "samurai-helmet" },
  { key: "ITEM", label: "Trang bị", icon: "battle-gear" },
  { key: "ENCHANTMENT", label: "Phù hiệu", icon: "winged-emblem" },
  { key: "ARCANA", label: "Bảng ngọc", icon: "gem-pendant" },
  { key: "SPELL", label: "Phụ trợ", icon: "magic-swirl" },
  { key: "TERM", label: "Thuật ngữ", icon: "spell-book" },
  { key: "GAME_MODE", label: "Chế độ chơi", icon: "gamepad" },
]

/** The documents of a mode, each a version of its own: the mode itself, its guide and its map. */
export type ModeDocument = "mode" | "auto-chess" | "map"

/** Which document of its mode an entry stands in, as its part says: `map/objects[2]`. */
export const modeDocument = ({ partKey }: CoverageEntry) =>
  (/^(auto-chess|map)(?:\/|$)/.exec(partKey ?? "")?.[1] ?? "mode") as ModeDocument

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
  body: "Nội dung",
  effect: "Hiệu ứng",
  edition: "Phiên bản",
  group: "Nhóm",
  label: "Nhãn",
  note: "Ghi chú",
  notes: "Ghi chú",
  notice: "Lời nhắc",
  playersLabel: "Số người",
  reward: "Phần thưởng",
  section: "Danh sách",
  steps: "Diễn biến",
  tags: "Thẻ",
  task: "Nhiệm vụ",
  valueLabel: "Tên chỉ số",
}

/** The name of a field inside the parts of its entry: `effect` of `tiers[1].effect`. */
export const fieldName = (key: string) => key.replace(/\[\d+\]$/, "").replace(/^.*\./, "")

export const fieldLabel = (key: string) => FIELD_LABELS[fieldName(key)] ?? key

/** The languages a page lists, Vietnamese first: those Admin offers, then any other the content is written in. */
export function coverageLocales(offered: readonly string[], coverage: TranslationCoverage | undefined) {
  return [...new Set([...offered, ...(coverage?.locales ?? [])])]
}

/** A field exists once some language has text for it; then every language needs its own. */
export const isMissing = (field: CoverageField, locale: string) => !field.written.includes(locale)

export interface MissingEntry {
  entry: CoverageEntry
  fields: CoverageField[]
}

/** The entries of the area still missing a field in `locale`, each with the fields it misses, in catalog order. */
export function missingEntries(entries: readonly CoverageEntry[], area: TranslationArea | null, locale: string) {
  return entries.flatMap((entry): MissingEntry[] => {
    if (area && entry.area !== area) return []
    const fields = entry.fields.filter((field) => isMissing(field, locale))
    return fields.length ? [{ entry, fields }] : []
  })
}

/** Whether the entry matches a search: its name, code or part key, ignoring case and accents, or whose it is. */
export const matchesEntry = (entry: CoverageEntry, query: string, context?: string | null) =>
  matchesQuery(query, entry.name, entry.ownerCode, entry.partKey, context)

/** The Admin page of the entry, opened in `locale` where it can be. */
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
    case "GAME_MODE": {
      const document = modeDocument(entry)
      return `/game-modes/${entry.ownerId}${document === "mode" ? "" : `/${document}`}`
    }
  }
}

/** The names of the heroes and the modes, by id, so a skill, a skin or a rule can say whose it is. */
export const ownerNames = (entries: readonly CoverageEntry[]) =>
  new Map(
    entries
      .filter(({ area, partKey }) => area === "HERO_PROFILE" || (area === "GAME_MODE" && !partKey))
      .map((entry) => [entry.ownerId, entry.name]),
  )

const DOCUMENT_NAMES: Record<ModeDocument, string | null> = { mode: null, "auto-chess": "cẩm nang", map: "bản đồ" }

/**
 * What an entry belongs to: the hero of a skill or skin, the mode of a rule or an item, the target of a spell's own
 * text; null otherwise.
 */
export function entryContext(entry: CoverageEntry, owners: ReadonlyMap<string, string>) {
  const owner = owners.get(entry.ownerId) ?? entry.ownerCode
  if (entry.area === "HERO_SKILL" || entry.area === "HERO_SKIN") return owner
  if (entry.area === "GAME_MODE" && entry.partKey)
    return [owner, DOCUMENT_NAMES[modeDocument(entry)]].filter(Boolean).join(", ")
  return entry.area === "SPELL" ? entry.partKey : null
}
