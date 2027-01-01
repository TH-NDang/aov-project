import { useQueries, useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { useSearchParams } from "react-router"
import { useWikiContext } from "../../context/wiki-context"
import { heroCatalogQuery, rankingSeriesQuery } from "../../lib/hero-api"
import { inMarketOrder } from "../../lib/market-order"
import { changeKind } from "../../lib/published-change-subjects"
import { blendMarkets } from "../../lib/ranking-blend"
import {
  marketPatches,
  patchedKinds,
  rankingComparisons,
  rankingRows,
  type RankingComparison,
  type RankingPatch,
} from "../../lib/ranking-series"
import type { MarketRelease } from "../../lib/market-releases"
import { releaseChangesQuery, useMarketReleases } from "../../lib/use-market-releases"

export type RankedComparison = RankingComparison<MarketRelease>
export type RankedPatch = RankingPatch<MarketRelease>

const NO_PATCHES: readonly RankedPatch[] = []

/** The `board` of every market put together. */
export const ALL_MARKETS = "ALL"

/**
 * The ranked page's data: the market's captures, what they can be compared across, the comparison in force and what its
 * patches did to each hero. The market has a parameter of its own (`board`): the Wiki's catalog knows one market so
 * far, while the boards may cover others. `ALL` blends the markets once two of them have captures.
 */
export function useRanked() {
  const scope = useWikiContext()
  const [params, setParams] = useSearchParams()
  const board = params.get("board") ?? scope.region
  const asked = board === ALL_MARKETS ? scope.region : board
  const own = useQuery(rankingSeriesQuery(asked))
  const markets = inMarketOrder(own.data?.markets ?? [], scope.region)
  // A market without captures, such as the catalog's own before its first one, gives way to one that has them.
  const region =
    markets.length && !markets.some((market) => market.regionCode === asked) ? markets[0]!.regionCode : asked
  const other = useQuery({ ...rankingSeriesQuery(region), enabled: region !== asked })
  const query = region === asked ? own : other
  const series = query.data

  const blending = board === ALL_MARKETS && markets.length > 1
  const boards = useQueries({
    queries: blending ? markets.map((market) => rankingSeriesQuery(market.regionCode)) : [],
  })

  const releases = useMarketReleases(scope)
  const catalog = useQuery(heroCatalogQuery(scope))
  const versions = releases.data
  const patches = useMemo(() => marketPatches(versions ?? [], region), [versions, region])
  const comparisons = useMemo(() => (series ? rankingComparisons(series.snapshots, patches) : []), [series, patches])
  const comparison: RankedComparison | undefined =
    comparisons.find((entry) => entry.key === params.get("vs")) ?? comparisons[0]

  // Without the patches nothing tells which captures are of one version, so nothing is blended then.
  const blend =
    blending && versions && boards.every((entry) => entry.data)
      ? blendMarkets(
          markets.map(({ regionCode }, at) => ({
            regionCode,
            series: boards[at]!.data!,
            patches: marketPatches(versions, regionCode),
          })),
        )
      : undefined

  // A patch reaches each market on its own day, so what it changed is read one market at a time.
  const between = (!blending && comparison?.patches) || NO_PATCHES
  const changes = useQueries({ queries: between.map((entry) => releaseChangesQuery(scope, entry.patch, "HERO")) })
  const forms = new Map((catalog.data?.items ?? []).map((hero) => [hero.id, (hero.forms ?? []).map((form) => form.id)]))
  const kinds = patchedKinds(
    changes.map((change) => ({ rows: change.data ?? [] })),
    changeKind,
    forms,
  )
  const rows = useMemo(() => (series ? rankingRows(series, comparison) : []), [series, comparison])

  // Another market is another page of figures, so Back returns to the one before; what narrows or orders the list is not.
  const set = (values: Record<string, string | null | undefined>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [name, value] of Object.entries(values)) {
          if (value) next.set(name, value)
          else next.delete(name)
        }
        return next
      },
      { replace: !("board" in values), preventScrollReset: true },
    )

  const shared = {
    markets,
    series,
    patches,
    comparisons,
    kinds,
    params,
    set,
    /** The changes are read after the board, so the board does not wait for them. */
    changesPending: changes.some((change) => change.isPending),
    changesFailed: changes.some((change) => change.isError),
  }
  if (blending)
    return {
      ...shared,
      region: ALL_MARKETS,
      blend,
      comparison: undefined,
      rows: blend?.rows ?? [],
      pending: [releases, ...boards].some((entry) => entry.isPending),
      failed: [releases, ...boards].some((entry) => entry.isError),
      retry: () => [releases, ...boards].forEach((entry) => void (entry.isError && entry.refetch())),
    }
  return {
    ...shared,
    region,
    blend: undefined,
    comparison,
    rows,
    pending: query.isPending || (releases.isPending && !releases.isError),
    failed: query.isError,
    retry: () => void query.refetch(),
  }
}

export type Ranked = ReturnType<typeof useRanked>
