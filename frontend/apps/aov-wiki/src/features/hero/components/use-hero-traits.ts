import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../../../context/wiki-context"
import { heroTraitIndexQuery, type HeroDetail } from "../../../lib/hero-api"
import { heroTraits, type PublicHeroTrait } from "../model/hero-trait-list"

/** The hero's kit traits (ADR-029), each with how many heroes share it. */
export function useHeroTraits(hero: HeroDetail) {
  const { region } = useWikiContext()
  const index = useQuery(heroTraitIndexQuery(region))
  const skills = hero.content.skills as { traits?: PublicHeroTrait[] } | null | undefined
  return heroTraits(skills?.traits ?? [], index.data?.traits)
}
