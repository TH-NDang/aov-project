import { useQuery } from "@tanstack/react-query"
import type { TrendPatch } from "../components/ranking-trend"
import { useWikiContext } from "../context/wiki-context"
import { heroCatalogQuery } from "./hero-api"
import { changeKind } from "./published-change-subjects"
import type { RankingPatch } from "./ranking-series"
import { heroChangesQuery, type PatchRelease } from "./updates-api"

/**
 * A market's patches as a hero's trend draws them, each with what it did to the hero. A form also takes the changes to
 * the part it shares with its hero's other forms (ADR-024). Patches the hero sat out stay on the chart without a mark.
 */
export function useHeroTrendPatches(heroId: string, patches: readonly RankingPatch<PatchRelease>[]): TrendPatch[] {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope))
  const holder = catalog.data?.items.find((hero) => hero.forms?.some((form) => form.id === heroId))
  const own = useQuery(heroChangesQuery(scope, heroId))
  const shared = useQuery({ ...heroChangesQuery(scope, holder?.id ?? heroId), enabled: !!holder })
  const kinds = new Map<string, string>()
  for (const row of [...(shared.data ?? []), ...(own.data ?? [])]) {
    const kind = changeKind(row)
    const variant = row.patchVariantId
    if (kind && variant) kinds.set(variant, kinds.has(variant) && kinds.get(variant) !== kind ? "ADJUSTMENT" : kind)
  }
  return patches.map(({ code, day, patch }) => ({ code, day, kind: kinds.get(patch.variantId) }))
}
