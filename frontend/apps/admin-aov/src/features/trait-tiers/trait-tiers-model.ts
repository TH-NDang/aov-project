import type { TierChange, TraitTierHero } from "./trait-tiers-api"

/** The tiers an editor has picked and not saved yet, by hero id; null clears a tier. */
export type TierEdits = ReadonlyMap<string, number | null>

export const TIERS = [5, 4, 3, 2, 1] as const

/** The tier a hero shows while editing: the unsaved pick, else the saved tier. */
export function shownTier(hero: TraitTierHero, edits: TierEdits): number | null {
  return edits.has(hero.id) ? edits.get(hero.id)! : hero.tier
}

/** Picks a tier, or drops the pick when it matches what is saved. */
export function pickTier(edits: TierEdits, hero: TraitTierHero, tier: number | null): Map<string, number | null> {
  const next = new Map(edits)
  if (tier === hero.tier) next.delete(hero.id)
  else next.set(hero.id, tier)
  return next
}

/** Gives every hero without a tier, saved or picked, the tier its kit suggests. */
export function acceptSuggestions(heroes: readonly TraitTierHero[], edits: TierEdits): Map<string, number | null> {
  const next = new Map(edits)
  for (const hero of heroes) if (shownTier(hero, edits) == null) next.set(hero.id, hero.suggestedTier)
  return next
}

/** How many heroes have no tier yet once the picks are saved. */
export function untiered(heroes: readonly TraitTierHero[], edits: TierEdits): number {
  return heroes.filter((hero) => shownTier(hero, edits) == null).length
}

/** The changes to send, each naming the tier the editor read so a change made meanwhile is refused. */
export function tierChanges(heroes: readonly TraitTierHero[], edits: TierEdits): TierChange[] {
  return heroes.flatMap((hero) =>
    edits.has(hero.id) && edits.get(hero.id) !== hero.tier
      ? [{ heroId: hero.id, tier: edits.get(hero.id)!, previousTier: hero.tier }]
      : [],
  )
}

/** How many heroes sit at each tier once the picks are saved, strongest first. */
export function tierCounts(heroes: readonly TraitTierHero[], edits: TierEdits): { tier: number; count: number }[] {
  return TIERS.map((tier) => ({ tier, count: heroes.filter((hero) => shownTier(hero, edits) === tier).length }))
}

/** What the kit says, in a few words: skills, passive, control seconds and cooldown, in Vietnamese. */
export function kitSummary(hero: TraitTierHero): string {
  const parts = [`${hero.skills} chiêu`]
  if (hero.passive) parts.push("bị động")
  if (hero.control != null) parts.push(`khống ${hero.control} giây`)
  if (hero.cooldown != null) parts.push(`hồi ${hero.cooldown} giây`)
  return parts.join(" · ")
}
