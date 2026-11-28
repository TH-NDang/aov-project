import { heroTraitInfo, heroTraitOrder, type HeroTraitGroup } from "@aov/ui/lib/hero-traits"

/** A trait an editor confirmed, with its detail line in the reader's language when one is written. */
export interface PublicHeroTrait {
  code: string
  skillKeys: string[]
  detail?: string | null
}

/** One hero's place among the heroes that share a trait: first is the strongest at it. */
export interface TraitIndexEntry {
  id: string
  code: string
  /** 1 is the strongest; shared by heroes the ranking cannot tell apart; null until an editor gives a tier. */
  rank?: number | null
  /** How strong the trait is in the hero's kit, from 1 to 5, as an editor gave it. */
  tier?: number | null
}

export interface TraitStanding {
  code: string
  group: HeroTraitGroup
  skillKeys: string[]
  detail: string | null
  rank: number | null
  /** How many heroes share the trait, this one included. */
  of: number
  tier: number | null
}

/**
 * The hero's traits with where it stands among the heroes sharing each one, the ones it ranks highest at first. A
 * trait that has no ranking yet keeps the shared order after the ranked ones.
 */
export function traitStandings(
  traits: readonly PublicHeroTrait[],
  index: readonly { code: string; heroes: readonly TraitIndexEntry[] }[] | undefined,
  heroId: string,
): TraitStanding[] {
  const standings = traits.flatMap((trait) => {
    const info = heroTraitInfo(trait.code)
    if (!info) return []
    const heroes = index?.find((entry) => entry.code === trait.code)?.heroes ?? []
    const own = heroes.find((entry) => entry.id === heroId)
    return [
      {
        code: trait.code,
        group: info.group,
        skillKeys: trait.skillKeys,
        detail: trait.detail ?? null,
        rank: own?.rank ?? null,
        of: Math.max(heroes.length, 1),
        tier: own?.tier ?? null,
      },
    ]
  })
  const share = (standing: TraitStanding) => (standing.rank == null ? 2 : standing.rank / standing.of)
  return standings.sort(
    (left, right) => share(left) - share(right) || heroTraitOrder(left.code) - heroTraitOrder(right.code),
  )
}

/** The heroes of a trait from the strongest, ranked ones before those still waiting for a tier, in the API's order. */
export function traitLadder<T extends TraitIndexEntry>(heroes: readonly T[]): T[] {
  const place = (entry: T) => entry.rank ?? Number.MAX_SAFE_INTEGER
  return [...heroes].sort((left, right) => place(left) - place(right))
}
