import { isVietnameseLocale, localeText } from "@aov/ui/lib/locale-text"
import type { HeroGlyphName } from "../components/hero-glyph"
import { foldSearchText } from "@aov/ui/lib/search-text"

export type HeroRole = "TANK" | "WARRIOR" | "ASSASSIN" | "MAGE" | "MARKSMAN" | "SUPPORT"
export type HeroPosition = "TOP" | "JUNGLE" | "MID" | "DRAGON" | "SUPPORT"

export interface HeroFilterOption<Value extends string> {
  value: Value
  label: string
  english: string
  glyph: HeroGlyphName
  /** A shorter name for a tile under its mark, where the full one does not fit. */
  short?: string
  shortEnglish?: string
}

export const HERO_ROLES: readonly HeroFilterOption<HeroRole>[] = [
  { value: "TANK", label: "Đỡ đòn", english: "Tank", glyph: "tank" },
  { value: "WARRIOR", label: "Đấu sĩ", english: "Warrior", glyph: "warrior" },
  { value: "ASSASSIN", label: "Sát thủ", english: "Assassin", glyph: "assassin" },
  { value: "MAGE", label: "Pháp sư", english: "Mage", glyph: "mage" },
  { value: "MARKSMAN", label: "Xạ thủ", english: "Marksman", glyph: "marksman" },
  { value: "SUPPORT", label: "Trợ thủ", english: "Support", glyph: "support" },
]

/** The colour each role is marked with where heroes stand by role, from the status tokens. */
export const HERO_ROLE_TONES: Readonly<Record<HeroRole, string>> = {
  TANK: "var(--aov-info)",
  WARRIOR: "var(--aov-warning)",
  ASSASSIN: "var(--aov-danger)",
  MAGE: "var(--aov-game-magic)",
  MARKSMAN: "color-mix(in srgb, var(--aov-info) 45%, var(--aov-success))",
  SUPPORT: "var(--aov-success)",
}

export const HERO_POSITIONS: readonly HeroFilterOption<HeroPosition>[] = [
  {
    value: "TOP",
    label: "Đường Caesar",
    english: "Dark Slayer lane",
    glyph: "top",
    short: "Caesar",
    shortEnglish: "Slayer",
  },
  { value: "JUNGLE", label: "Đi rừng", english: "Jungle", glyph: "jungle" },
  { value: "MID", label: "Đường giữa", english: "Mid lane", glyph: "mid", short: "Giữa", shortEnglish: "Mid" },
  {
    value: "DRAGON",
    label: "Đường Rồng",
    english: "Abyssal Dragon lane",
    glyph: "dragon",
    short: "Rồng",
    shortEnglish: "Dragon",
  },
  { value: "SUPPORT", label: "Hỗ trợ", english: "Support", glyph: "roam", short: "Hỗ trợ", shortEnglish: "Roam" },
]

/** How hard a hero is to play, in the three bands the library filters by. */
export type HeroDifficulty = "EASY" | "MEDIUM" | "HARD"

export const HERO_DIFFICULTIES: readonly HeroFilterOption<HeroDifficulty>[] = [
  { value: "EASY", label: "Dễ", english: "Easy", glyph: "easy" },
  { value: "MEDIUM", label: "Trung bình", english: "Medium", glyph: "medium" },
  { value: "HARD", label: "Khó", english: "Hard", glyph: "hard" },
]

/** The one choice that keeps the heroes the selected version changed. */
export type HeroChange = "CHANGED"

export const HERO_CHANGE: readonly HeroFilterOption<HeroChange>[] = [
  {
    value: "CHANGED",
    label: "Đổi ở bản này",
    english: "Changed in this version",
    glyph: "changed",
    short: "Mới đổi",
    shortEnglish: "Changed",
  },
]

export function localizedHeroOptions<Value extends HeroRole | HeroPosition | HeroDifficulty | HeroChange>(
  options: readonly HeroFilterOption<Value>[],
  locale: string,
): readonly HeroFilterOption<Value>[] {
  if (isVietnameseLocale(locale)) return options
  const text = localeText(locale)
  return options.map((option) => ({
    ...option,
    label: text(option.label, option.english),
    short: option.shortEnglish && text(option.short ?? option.label, option.shortEnglish),
  }))
}

/** The name a tile writes under its mark: the short one where there is one. */
export const heroOptionShort = (option: HeroFilterOption<string>) => option.short ?? option.label

export function normalizedHeroSearch(value: string) {
  return foldSearchText(value).trim()
}

export function selectedHeroFilters<Value extends string>(
  query: string | null,
  options: readonly HeroFilterOption<Value>[],
) {
  const selected = new Set((query || "").split(",").map((value) => value.trim().toUpperCase()))
  return options.filter((option) => selected.has(option.value)).map((option) => option.value)
}
