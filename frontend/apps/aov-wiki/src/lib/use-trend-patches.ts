import { useQueries, useQuery } from "@tanstack/react-query"
import type { TrendPatch } from "../components/ranking-trend"
import { useWikiContext } from "../context/wiki-context"
import { heroCatalogQuery } from "./hero-api"
import type { MarketRelease } from "./market-releases"
import { changeKind } from "./published-change-subjects"
import type { RankingPatch } from "./ranking-series"
import { heroChangesQuery } from "./updates-api"
import { releaseChangesQuery } from "./use-market-releases"

/**
 * A market's patches as a hero's trend draws them, each with what it did to the hero. A form also takes the changes to
 * the part it shares with its hero's other forms (ADR-024). Patches the hero sat out stay on the chart without a mark.
 * A hero's history holds only what the Wiki's own market got, so a version out elsewhere is read from its own notes.
 */
export function useHeroTrendPatches(heroId: string, patches: readonly RankingPatch<MarketRelease>[]): TrendPatch[] {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope))
  const holder = catalog.data?.items.find((hero) => hero.forms?.some((form) => form.id === heroId))
  const own = useQuery(heroChangesQuery(scope, heroId))
  const shared = useQuery({ ...heroChangesQuery(scope, holder?.id ?? heroId), enabled: !!holder })
  const ahead = patches.flatMap(({ patch }) => (patch.ahead ? patch : []))
  const notes = useQueries({ queries: ahead.map((patch) => releaseChangesQuery(scope, patch, "HERO")) })
  const elsewhere = notes.flatMap((note, at) =>
    (note.data ?? [])
      .filter((row) => row.heroId === heroId || (holder && row.heroId === holder.id))
      .map((row) => ({ ...row, patchVariantId: ahead[at]!.variantId })),
  )
  const kinds = new Map<string, string>()
  for (const row of [...(shared.data ?? []), ...(own.data ?? []), ...elsewhere]) {
    const kind = changeKind(row)
    const variant = row.patchVariantId
    if (kind && variant) kinds.set(variant, kinds.has(variant) && kinds.get(variant) !== kind ? "ADJUSTMENT" : kind)
  }
  return patches.map(({ code, day, patch }) => ({ code, day, kind: kinds.get(patch.variantId) }))
}
