import { useCallback, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { arcanaPageTotals } from "@aov/ui/lib/arcana-totals"
import { useWikiContext } from "../../../context/wiki-context"
import { heroKitIndexQuery, heroStatIndexQuery, heroStatRulesQuery, type HeroListItem } from "../../../lib/hero-api"
import { MAX_HERO_LEVEL } from "../../../lib/hero-stat-analysis"
import { readArcanaPage, statsOf } from "./arcana-page-model"
import { growsWithMagic, loadoutMoments, loadoutStats, type LoadoutItem } from "./loadout-stats"
import type { BuildCatalog } from "./use-build-catalog"

/**
 * Reads what a set of items gives the build's hero at the last level, beside the arcana page of the build, so the items
 * on the board and one the reader only points at are worked out alike.
 */
export function useLoadout({
  hero,
  slots,
  catalog,
}: {
  hero: HeroListItem | undefined
  /** The arcana page as the address writes it. */
  slots: string | null
  catalog: BuildCatalog
}) {
  const { region } = useWikiContext()
  const rules = useQuery(heroStatRulesQuery())
  const index = useQuery({ ...heroStatIndexQuery(region), enabled: !!hero })
  const kits = useQuery(heroKitIndexQuery(region))
  const heroCode = hero?.code
  const stats = index.data?.heroes.find((entry) => entry.code === heroCode)?.stats
  const kit = kits.data?.heroes.find((entry) => entry.code === heroCode)
  const arcana = useMemo(
    () => arcanaPageTotals(readArcanaPage(slots, catalog.arcana.arcana), statsOf(catalog.arcana.arcana)),
    [slots, catalog.arcana],
  )
  const itemsOf = useCallback(
    (codes: readonly (string | null)[]) =>
      codes.map((code): LoadoutItem | null => {
        const content = code ? catalog.item.get(code)?.content : undefined
        return code && content ? { code, stats: content.stats, effects: content.effects } : null
      }),
    [catalog.item],
  )
  const shared = rules.data
  const read = useCallback(
    (codes: readonly (string | null)[]) =>
      loadoutStats({
        level: MAX_HERO_LEVEL,
        hero: heroCode && stats && shared ? { stats, magic: growsWithMagic(kit) } : undefined,
        rules: shared,
        items: itemsOf(codes),
        arcana,
      }),
    [heroCode, stats, kit, shared, itemsOf, arcana],
  )
  const readMoments = useCallback(
    (codes: readonly (string | null)[]) => loadoutMoments(itemsOf(codes), MAX_HERO_LEVEL),
    [itemsOf],
  )
  return {
    read,
    readMoments,
    /** The hero's own stats are still on their way. */
    pending: !!hero && (index.isPending || rules.isPending),
    /** The hero's own stats count in what `read` gives. */
    counted: !!(hero && stats && shared),
  }
}
