import type { SkinRankKey } from "@aov/ui/components/skin-tier-marks"
import type { PassReward } from "./pass-rewards"
import type { SkinEntry } from "./skin-api"
import { skinPlace, skinStanding } from "./skin-groups.ts"
import { SKIN_RANKS } from "./skin-tiers.ts"

/**
 * How the skin library is laid out: a row for each hero (most skins first, or heroes A–Z), or every skin at once in
 * sections of one month of release, one rank or one letter.
 */
export const SKIN_VIEWS = ["hero", "release", "hero-name", "tier", "name"] as const
export type SkinView = (typeof SKIN_VIEWS)[number]

export function isSkinView(value: string): value is SkinView {
  return (SKIN_VIEWS as readonly string[]).includes(value)
}

/**
 * The letters a name can start with, in the order the sections follow: D with a stroke after D, as Vietnamese spells
 * it.
 */
// vi-only: a letter of the alphabet the names are written in, not a word.
export const SKIN_LETTERS = [..."ABCD", "Đ", ..."EFGHIJKLMNOPQRSTUVWXYZ", "#"] as const

/**
 * The letter a name is filed under: its first letter without marks (A with a hook above is A), D with a stroke on its
 * own, or # for anything else.
 */
export function letterOf(name: string) {
  const first = name.trim().charAt(0)
  // vi-only: the letter itself, matched in a name.
  if (first === "đ" || first === "Đ") return "Đ"
  const plain = first.normalize("NFD").charAt(0).toUpperCase()
  return /^[A-Z]$/.test(plain) ? plain : "#"
}

const letterIndex = (name: string) => SKIN_LETTERS.indexOf(letterOf(name) as (typeof SKIN_LETTERS)[number])

/** A run of the list under one heading: a rank or a letter, and the skins or heroes it holds. */
export interface SkinSection<Item> {
  key: string
  /** Set on the sections of the tier view; null for skins of no rank. */
  rank?: SkinRankKey | null
  items: Item[]
}

/** Cuts a list already in order into runs that share a key. */
function runs<Item>(items: readonly Item[], keyOf: (item: Item) => string) {
  const sections: SkinSection<Item>[] = []
  for (const item of items) {
    const key = keyOf(item)
    const last = sections.at(-1)
    if (last?.key === key) last.items.push(item)
    else sections.push({ key, items: [item] })
  }
  return sections
}

/** Every skin A–Z by its name, in sections of one letter; skins of one name follow their heroes' names. */
export function skinsByName(skins: readonly SkinEntry[], locale: string) {
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  const ordered = [...skins].sort(
    (a, b) =>
      letterIndex(a.name) - letterIndex(b.name) ||
      compare(a.name, b.name) ||
      compare(a.heroName, b.heroName) ||
      compare(a.skinKey, b.skinKey),
  )
  return runs(ordered, (skin) => letterOf(skin.name))
}

/**
 * Every skin from the finest rank down, in sections of one rank, the theme estimates counting as their rank (as on
 * the hero page); skins of no rank close the list. Within a rank, heroes A–Z.
 */
export function skinsByTier(skins: readonly SkinEntry[], locale: string) {
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  const ordered = [...skins].sort(
    (a, b) =>
      skinStanding(a) - skinStanding(b) ||
      compare(a.heroName, b.heroName) ||
      compare(a.name, b.name) ||
      compare(a.skinKey, b.skinKey),
  )
  return runs(ordered, (skin) => skinPlace(skin).rank ?? "none").map((section) => ({
    ...section,
    rank: section.key === "none" ? null : (section.key as SkinRankKey),
  }))
}

/** The key of the section of battle pass skins whose level the season lists do not give. */
export const NO_PASS_LEVEL = "none"

/**
 * Battle pass skins in sections of one level, the highest level first, as the owner asked (13/12/2026); within a
 * level the newest pass first, then heroes A–Z. Skins whose level is not known close the list.
 */
export function skinsByPassLevel(
  skins: readonly SkinEntry[],
  rewards: ReadonlyMap<string, PassReward>,
  locale: string,
) {
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  const reward = (skin: SkinEntry) => rewards.get(skin.skinKey)
  const ordered = [...skins].sort(
    (a, b) =>
      (reward(b)?.level ?? -1) - (reward(a)?.level ?? -1) ||
      (reward(b)?.pass ?? -1) - (reward(a)?.pass ?? -1) ||
      compare(a.heroName, b.heroName) ||
      compare(a.name, b.name) ||
      compare(a.skinKey, b.skinKey),
  )
  return runs(ordered, (skin) => String(reward(skin)?.level ?? NO_PASS_LEVEL))
}

/** Heroes A–Z, each with its skins as they were ordered, in sections of one letter. */
export function heroesByName(groups: readonly SkinEntry[][], locale: string) {
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  const ordered = [...groups].sort(
    (a, b) =>
      letterIndex(a[0].heroName) - letterIndex(b[0].heroName) ||
      compare(a[0].heroName, b[0].heroName) ||
      compare(a[0].heroCode, b[0].heroCode),
  )
  return runs(ordered, (group) => letterOf(group[0].heroName))
}

/** The keys a jump strip offers for a view, in order: every letter, or every rank and then "no rank". */
export function sectionKeys(view: SkinView): readonly string[] {
  return view === "tier" ? [...SKIN_RANKS, "none"] : SKIN_LETTERS
}

/** Where each section starts in the whole list, counted in its items, so a jump can reveal the rows before it. */
export function sectionStarts<Item>(sections: readonly SkinSection<Item>[]) {
  const starts = new Map<string, number>()
  let count = 0
  for (const section of sections) {
    starts.set(section.key, count)
    count += section.items.length
  }
  return starts
}

/** The sections, cut after the first `count` items, so a long list can be drawn a part at a time. */
export function revealedSections<Item>(sections: readonly SkinSection<Item>[], count: number) {
  const shown: SkinSection<Item>[] = []
  let left = count
  for (const section of sections) {
    if (left <= 0) break
    shown.push(left >= section.items.length ? section : { ...section, items: section.items.slice(0, left) })
    left -= section.items.length
  }
  return shown
}
