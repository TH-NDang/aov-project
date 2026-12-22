import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../context/wiki-context"
import { heroCatalogQuery, type HeroMedia } from "../lib/hero-api"
import { heroFormPath } from "../lib/hero-forms"

export interface HeroLink {
  /** The hero's code, or its parent's for a form. */
  code: string
  name: string
  path: string
  head?: HeroMedia
}

/** Every hero and form readers can open, by id, so lists of other heroes can name and link them. */
export function useHeroLinks() {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope))
  return useMemo(() => {
    const links = new Map<string, HeroLink>()
    for (const hero of catalog.data?.items ?? []) {
      links.set(hero.id, { code: hero.code, name: hero.name, path: `/hero/${hero.code}`, head: hero.head })
      for (const form of hero.forms ?? [])
        links.set(form.id, {
          code: hero.code,
          name: form.name,
          path: heroFormPath(hero.code, form.formKey, hero.forms),
          head: form.head ?? hero.head,
        })
    }
    return links
  }, [catalog.data])
}
