import { HERO_TRAIT_GROUPS, heroTraitInfo, heroTraitOrder, type HeroTraitGroup } from "@aov/ui/lib/hero-traits"

/** A trait an editor confirmed, with its detail line in the reader's language when one is written. */
export interface PublicHeroTrait {
  code: string
  skillKeys: string[]
  detail?: string | null
}

/** A hero that has a trait, as the index lists it. */
export interface TraitIndexEntry {
  id: string
  code: string
}

export interface HeroTrait {
  code: string
  group: HeroTraitGroup
  skillKeys: string[]
  detail: string | null
  /** How many heroes share the trait, this one included. */
  of: number
}

/** The hero's traits the Wiki knows, in the shared order, each with how many heroes share it. */
export function heroTraits(
  traits: readonly PublicHeroTrait[],
  index: readonly { code: string; heroes: readonly TraitIndexEntry[] }[] | undefined,
): HeroTrait[] {
  return traits
    .flatMap((trait) => {
      const info = heroTraitInfo(trait.code)
      if (!info) return []
      const heroes = index?.find((entry) => entry.code === trait.code)?.heroes ?? []
      return [
        {
          code: trait.code,
          group: info.group,
          skillKeys: trait.skillKeys,
          detail: trait.detail ?? null,
          of: Math.max(heroes.length, 1),
        },
      ]
    })
    .sort((left, right) => heroTraitOrder(left.code) - heroTraitOrder(right.code))
}

/** The traits by group, in the shared order of the groups, leaving out the groups the hero has nothing in. */
export function traitGroups(traits: readonly HeroTrait[]) {
  return HERO_TRAIT_GROUPS.map((group) => ({
    group: group.key,
    traits: traits.filter((trait) => trait.group === group.key),
  })).filter((entry) => entry.traits.length)
}

/** The heroes in the reader's alphabetical order of their names. */
export function alphabetical<T>(heroes: readonly T[], name: (hero: T) => string, locale: string): T[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true })
  return [...heroes].sort((left, right) => collator.compare(name(left), name(right)))
}
