import { boardMatches } from "@aov/ui/lib/hero-ranking"
import { rankedTier } from "@aov/ui/lib/hero-tier"
import type { HeroListItem, HeroPriceIndex, HeroRankingBoard, HeroReleaseIndex } from "./hero-api.ts"
import type { HeroPrice, HeroStanding } from "./hero-order.ts"
import type { Release } from "./skin-release.ts"

/** Each hero's place in the latest confirmed ranking, by hero id. */
export function heroStandings(board: HeroRankingBoard | undefined, heroes: readonly HeroListItem[]) {
  const matches = boardMatches(board?.snapshot?.regionCode)
  const ranked = new Map<string, HeroStanding>(
    (board?.snapshot ? board.entries : []).map(({ heroId, winRate, pickRate, banRate }) => {
      const rates = { winRate, pickRate, banRate }
      return [heroId, { ...rates, tier: rankedTier(rates, matches)?.tier ?? null }]
    }),
  )
  // The game ranks each form of a hero that holds forms, not the hero: its card takes the default form's place.
  for (const hero of heroes) {
    const form = (hero.forms ?? []).find((candidate) => ranked.has(candidate.id))
    if (!ranked.has(hero.id) && form) ranked.set(hero.id, ranked.get(form.id)!)
  }
  return ranked
}

/** Today's price of each hero, by hero id. */
export function heroPrices(shop: HeroPriceIndex | undefined, heroes: readonly HeroListItem[]) {
  const priced = new Map<string, HeroPrice>((shop?.prices ?? []).map((entry) => [entry.heroId, entry]))
  // A hero that holds forms is sold as one: a form without a price of its own shows its hero's.
  for (const hero of heroes) {
    const shared = hero.holderId && priced.get(hero.holderId)
    if (!priced.has(hero.id) && shared) priced.set(hero.id, shared)
  }
  return priced
}

/** When each hero came out in the market the index is of, by hero id. */
export function heroReleases(dated: HeroReleaseIndex | undefined, heroes: readonly HeroListItem[]) {
  const known = new Map<string, Release>((dated?.releases ?? []).map((entry) => [entry.heroId, entry]))
  // A hero that holds forms came out with its first form; each form keeps its own day (ADR-053).
  for (const hero of heroes) {
    const first = (hero.forms ?? [])
      .map((form) => known.get(form.id))
      .filter((release): release is Release => !!release)
      .sort((a, b) => a.releasedOn.localeCompare(b.releasedOn))[0]
    if (!known.has(hero.id) && first) known.set(hero.id, first)
  }
  return known
}
