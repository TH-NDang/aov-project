import { useMemo } from "react"
import { useQueries, useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../context/wiki-context"
import { heroBuildsQuery } from "./hero-api"
import { marketRank } from "./market-order"
import { usualBuilds } from "./usual-build"
import { warehouseCatalogQuery } from "./warehouse-api"

/**
 * What the top players of every market usually build on a hero (ADR-026), one build for each way the hero is played.
 * `readings` are the markets it was added up from, the reader's own first.
 */
export function useUsualBuilds(heroCode: string) {
  const scope = useWikiContext()
  const items = useQuery(warehouseCatalogQuery("items", scope))
  const own = useQuery(heroBuildsQuery(heroCode, scope.region))
  const markets = [...(own.data?.markets ?? [])].sort(
    (a, b) => marketRank(a, scope.region) - marketRank(b, scope.region),
  )
  const readings = useQueries({ queries: markets.map((market) => heroBuildsQuery(heroCode, market)) }).map(
    (reading) => ({ pending: reading.isPending, data: reading.data }),
  )
  // Added up once every market has answered or failed, so the numbers do not move while reading.
  const pending = own.isPending || items.isPending || readings.some((reading) => reading.pending)
  const filled = readings.flatMap(({ data }) => (data?.sources.some((source) => source.builds.length) ? [data] : []))
  const usual = useMemo(() => {
    if (pending) return []
    const groups = new Map(
      (items.data ?? []).flatMap((entry) => (entry.kind === "items" ? [[entry.id, entry.content.categoryCode]] : [])),
    )
    return usualBuilds(
      filled.map((reading) => ({
        regionCode: reading.regionCode,
        builds: reading.sources.flatMap((source) => source.builds),
      })),
      (id) => groups.get(id),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `filled` is a new list each time; `pending` tells when it is whole.
  }, [pending, items.data, heroCode])
  return { pending, usual, readings: filled }
}
