import type { SkinEntry } from "./skin-api"
import { SKIN_RANKS, skinRankOf } from "./skin-tiers.ts"

export type HeroSort = "most" | "fewest" | "name"
export type SkinSort = "tier" | "name"

/** Where a label sits among the game's ranks, lowest first; -1 for a label that is not a rank, such as an event. */
export function skinTierRank(code: string | undefined) {
  const rank = skinRankOf(code)
  return rank ? SKIN_RANKS.length - 1 - SKIN_RANKS.indexOf(rank) : -1
}

export function groupSkins(skins: SkinEntry[], heroSort: HeroSort, skinSort: SkinSort, locale: string) {
  const byHero = new Map<string, SkinEntry[]>()
  for (const skin of skins) {
    const group = byHero.get(skin.heroId)
    if (group) group.push(skin)
    else byHero.set(skin.heroId, [skin])
  }
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  const tier = (skin: SkinEntry) => skinTierRank(skin.rarityCode ?? skin.badge?.code)
  const groups = [...byHero.values()]
  for (const group of groups) {
    group.sort(
      (a, b) =>
        (skinSort === "tier" ? tier(b) - tier(a) : 0) || compare(a.name, b.name) || compare(a.skinKey, b.skinKey),
    )
  }
  return groups.sort((a, b) => {
    const count = heroSort === "most" ? b.length - a.length : heroSort === "fewest" ? a.length - b.length : 0
    return count || compare(a[0].heroName, b[0].heroName) || compare(a[0].heroCode, b[0].heroCode)
  })
}
