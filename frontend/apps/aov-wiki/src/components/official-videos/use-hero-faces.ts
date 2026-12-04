import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../../context/wiki-context"
import { heroCatalogQuery } from "../../lib/hero-api"
import { resizedImageUrl } from "../../lib/sized-image"

/** A hero a video names, as its card and the Shorts player draw it. */
export interface HeroFace {
  id: string
  name: string
  code: string
  head: string | null
}

/** The heroes of the Wiki by id, read from the catalog the Wiki already keeps; empty while it loads. */
export function useHeroFaces() {
  const scope = useWikiContext()
  const heroes = useQuery(heroCatalogQuery(scope))
  return useMemo(() => {
    const faces = new Map<string, HeroFace>()
    for (const hero of heroes.data?.items ?? []) {
      const head = hero.head?.currentVersion?.url
      faces.set(hero.id, {
        id: hero.id,
        name: hero.name,
        code: hero.code,
        head: head ? resizedImageUrl(head, 48) : null,
      })
    }
    return faces
  }, [heroes.data])
}

/** The faces of the heroes a video names, in its order, leaving out any the Wiki does not publish. */
export const facesOf = (faces: Map<string, HeroFace>, heroIds: readonly string[]) =>
  heroIds.flatMap((id) => faces.get(id) ?? [])
