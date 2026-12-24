import { useMemo } from "react"
import { useQueries, useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../context/wiki-context"
import { heroBuildsQuery } from "./hero-api"
import { marketRank } from "./market-order"
import { usualBuilds } from "./usual-build"
import { warehouseCatalogQuery } from "./warehouse-api"
import type { WarehouseContent } from "./warehouse-types"

/**
 * What the top players of every market usually build on a hero (ADR-026), one build for each way the hero is played.
 * `readings` are the markets it was added up from, the reader's own first.
 */
export function useUsualBuilds(heroCode: string) {
  const scope = useWikiContext()
  const items = useQuery(warehouseCatalogQuery("items", scope))
  const enchantments = useQuery(warehouseCatalogQuery("enchantments", scope))
  const arcana = useQuery(warehouseCatalogQuery("arcana", scope))
  const own = useQuery(heroBuildsQuery(heroCode, scope.region))
  const markets = [...(own.data?.markets ?? [])].sort(
    (a, b) => marketRank(a, scope.region) - marketRank(b, scope.region),
  )
  const readings = useQueries({ queries: markets.map((market) => heroBuildsQuery(heroCode, market)) }).map(
    (reading) => ({ pending: reading.isPending, data: reading.data }),
  )
  // Added up once every market has answered or failed, so the numbers do not move while reading.
  const pending =
    [own, items, enchantments, arcana].some((reading) => reading.isPending) ||
    readings.some((reading) => reading.pending)
  const filled = readings.flatMap(({ data }) => (data?.sources.some((source) => source.builds.length) ? [data] : []))
  const usual = useMemo(() => {
    if (pending) return []
    const known = new Map<string, WarehouseContent>(
      [items, enchantments, arcana].flatMap(({ data }) => data ?? []).map((entry) => [entry.id, entry.content]),
    )
    return usualBuilds(
      filled.map((reading) => ({
        regionCode: reading.regionCode,
        builds: reading.sources.flatMap((source) => source.builds),
      })),
      {
        groupOf: (id) => known.get(id)?.categoryCode,
        branchOf: (id) => known.get(id)?.branchCode,
        colorOf: (id) => known.get(id)?.color,
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `filled` is a new list each time; `pending` tells when it is whole.
  }, [pending, items.data, enchantments.data, arcana.data, heroCode])
  return { pending, usual, readings: filled }
}
