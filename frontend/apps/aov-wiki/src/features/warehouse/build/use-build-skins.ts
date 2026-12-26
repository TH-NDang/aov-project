import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../../../context/wiki-context"
import type { HeroListItem } from "../../../lib/hero-api"
import { currentScope, skinOwnersOf } from "../../../lib/hero-forms"
import { heroSkinsQuery, type SkinEntry } from "../../../lib/skin-api"
import { groupSkins } from "../../../lib/skin-groups"

const NONE: SkinEntry[] = []

/** The skins the build's hero can wear, finest first as on the hero's page; for a form, those every form shares too. */
export function useBuildSkins(hero: HeroListItem | undefined, heroes: readonly HeroListItem[], wanted: boolean) {
  const scope = useWikiContext()
  const owners = useMemo(() => (hero ? skinOwnersOf(heroes, hero) : []), [hero, heroes])
  const { data, isPending } = useQuery({
    ...heroSkinsQuery(currentScope(scope), owners[0] ?? ""),
    enabled: wanted && owners.length > 0,
  })
  const items = data?.items
  const skins = useMemo(() => {
    const own = items?.filter((skin) => owners.includes(skin.heroCode))
    return own?.length ? groupSkins(own, scope.locale).flat() : NONE
  }, [items, owners, scope.locale])
  return { skins, pending: wanted && !!hero && isPending }
}
