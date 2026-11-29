import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../../../context/wiki-context"
import { heroTraitIndexQuery, type HeroDetail } from "../../../lib/hero-api"
import { traitStandings, type PublicHeroTrait } from "../model/hero-trait-standing"

/** The hero's kit traits (ADR-029) with where it stands among the heroes sharing each one, best first. */
export function useTraitStandings(hero: HeroDetail) {
  const { region } = useWikiContext()
  const index = useQuery(heroTraitIndexQuery(region))
  const skills = hero.content.skills as { traits?: PublicHeroTrait[] } | null | undefined
  return traitStandings(skills?.traits ?? [], index.data?.traits, hero.id)
}
