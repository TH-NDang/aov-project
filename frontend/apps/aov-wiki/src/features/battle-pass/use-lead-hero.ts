import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../../context/wiki-context"
import { passLeadHero, type BattlePass } from "../../lib/battle-pass"
import { heroCatalogQuery, heroDetailQuery, type HeroListItem, type HeroMedia } from "../../lib/hero-api"
import type { SkinEntry } from "../../lib/skin-api"

/** The hero that leads a pass, with its wide artwork. */
export interface LeadHero {
  hero?: HeroListItem
  art?: HeroMedia
  /** Whether the hero or its artwork is still on its way. */
  pending: boolean
}

/**
 * The hero that leads a pass whose highest level gave a hero (`passLeadHero`); an empty answer for a pass led by a
 * skin. The list of heroes has no wide artwork, so the hero's own answer is read for it.
 */
export function useLeadHero(pass: BattlePass<SkinEntry> | undefined): LeadHero {
  const scope = useWikiContext()
  const code = pass ? passLeadHero(pass) : null
  const heroes = useQuery({ ...heroCatalogQuery(scope), enabled: code !== null })
  const hero = code === null ? undefined : heroes.data?.items.find((item) => item.code === code)
  const detail = useQuery({
    ...heroDetailQuery(hero?.id ?? "", { region: scope.region, locale: scope.locale }),
    enabled: !!hero,
  })
  if (code === null) return { pending: false }
  const pending = hero ? detail.isPending : heroes.isPending
  return { hero, art: detail.data?.media.SPLASH, pending }
}
