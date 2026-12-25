import { pageLink, type SharedLink } from "@aov/ui/components/share-link"
import { useWikiAddress } from "../../context/wiki-address"
import { useWikiContext } from "../../context/wiki-context"
import type { BattlePass } from "../../lib/battle-pass"
import { passMetaSource } from "../../lib/battle-pass-meta"
import { battlePassMeta } from "../../lib/seo/page-meta"
import type { SkinEntry } from "../../lib/skin-api"
import type { LeadHero } from "./use-lead-hero"

/**
 * The link that shares a pass: always its own address, also when it stands on the stage as the newest one, with the
 * name, words and artwork its static page gives the apps that read links.
 */
export function usePassLink(pass: BattlePass<SkinEntry>, { hero, art }: LeadHero): () => SharedLink {
  const { locale } = useWikiContext()
  const { address } = useWikiAddress()
  return () => {
    const meta = battlePassMeta(passMetaSource(pass, locale, hero && { name: hero.name, art }), locale)
    const absolute = (path: string) => new URL(path, window.location.origin).href
    return {
      ...pageLink(absolute(address(meta.path))),
      title: meta.heading,
      description: meta.description,
      image: meta.image && absolute(meta.image.url),
    }
  }
}
