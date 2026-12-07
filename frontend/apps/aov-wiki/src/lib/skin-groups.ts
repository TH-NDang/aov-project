import type { SkinRankKey } from "@aov/ui/components/skin-tier-marks"
import type { SkinEntry } from "./skin-api"
import { SKIN_RANKS, skinRankOf } from "./skin-tiers.ts"

export type HeroSort = "most" | "fewest" | "name"
export type SkinSort = "tier" | "name"

/** Where a label sits among the game's ranks, lowest first; -1 for a label that is not a rank, such as an event. */
export function skinTierRank(code: string | undefined) {
  const rank = skinRankOf(code)
  return rank ? SKIN_RANKS.length - 1 - SKIN_RANKS.indexOf(rank) : -1
}

/**
 * The rank a theme's skins stand at, though their labels name none: the owner's estimate (06/12/2026) for collabs,
 * esports, battle passes and rank rewards, and a middle rank for the rest. Within a rank, the themes keep this order.
 */
const THEME_RANKS: Record<string, SkinRankKey> = {
  "theme-hop-tac": "ss",
  "theme-giai-dau": "s-plus",
  "theme-so-su-menh": "s-plus",
  "theme-aov-day": "s-plus",
  "theme-tan-xuan": "s-plus",
  "theme-sinh-nhat": "s-plus",
  "theme-series": "s-plus",
  "theme-le-hoi": "s",
  "theme-thuong-hang": "a",
}
const THEMES = Object.keys(THEME_RANKS)

const labelOf = (skin: SkinEntry) => skin.rarityCode ?? skin.badge?.code

/**
 * The rank a skin stands at: the one its label names, else its theme's estimate (`guessed`), else none, for a label
 * filed under a theme added later or under no theme at all.
 */
export function skinPlace(skin: SkinEntry): { rank: SkinRankKey | null; guessed: boolean } {
  const rank = skinRankOf(labelOf(skin))
  if (rank) return { rank, guessed: false }
  const guess = THEME_RANKS[skin.badge?.group ?? ""]
  return guess ? { rank: guess, guessed: true } : { rank: null, guessed: false }
}

/**
 * Where a skin stands, finest first: by rank from SSS+ down to A, the skins whose label names the rank before those
 * placed by their theme, then the skins of no rank, a theme's before those of no theme.
 */
export function skinStanding(skin: SkinEntry) {
  const { rank, guessed } = skinPlace(skin)
  const step = rank ? SKIN_RANKS.indexOf(rank) : SKIN_RANKS.length
  const within = guessed ? 1 + THEMES.indexOf(skin.badge?.group ?? "") : rank || skin.badge?.group ? 0 : 1
  return step * (THEMES.length + 1) + within
}

/** A run of skins of one rank, as the hero page heads them; skins of no rank close the list without one. */
export interface SkinShelf {
  key: string
  rank?: SkinRankKey
  skins: SkinEntry[]
}

/** Cuts skins already in tier order into runs of one rank, a theme's estimate counting as its rank. */
export function skinShelves(skins: readonly SkinEntry[]): SkinShelf[] {
  const shelves: SkinShelf[] = []
  for (const skin of skins) {
    const rank = skinPlace(skin).rank ?? undefined
    const key = rank ?? "none"
    const last = shelves.at(-1)
    if (last?.key === key) last.skins.push(skin)
    else shelves.push({ key, rank, skins: [skin] })
  }
  return shelves
}

export function groupSkins(skins: SkinEntry[], heroSort: HeroSort, skinSort: SkinSort, locale: string) {
  const byHero = new Map<string, SkinEntry[]>()
  for (const skin of skins) {
    const group = byHero.get(skin.heroId)
    if (group) group.push(skin)
    else byHero.set(skin.heroId, [skin])
  }
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  // One label's skins stay together within a rank.
  const tier = (a: SkinEntry, b: SkinEntry) =>
    skinStanding(a) - skinStanding(b) || compare(a.badge?.name ?? labelOf(a) ?? "", b.badge?.name ?? labelOf(b) ?? "")
  const groups = [...byHero.values()]
  for (const group of groups) {
    group.sort(
      (a, b) => (skinSort === "tier" ? tier(a, b) : 0) || compare(a.name, b.name) || compare(a.skinKey, b.skinKey),
    )
  }
  return groups.sort((a, b) => {
    const count = heroSort === "most" ? b.length - a.length : heroSort === "fewest" ? a.length - b.length : 0
    return count || compare(a[0].heroName, b[0].heroName) || compare(a[0].heroCode, b[0].heroCode)
  })
}
