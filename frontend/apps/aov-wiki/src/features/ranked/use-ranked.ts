import { useQueries, useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { useSearchParams } from "react-router"
import { useWikiContext } from "../../context/wiki-context"
import { heroCatalogQuery, rankingSeriesQuery } from "../../lib/hero-api"
import { changeKind } from "../../lib/published-change-subjects"
import {
  marketPatches,
  patchedKinds,
  rankingComparisons,
  rankingRows,
  type RankingComparison,
  type RankingPatch,
} from "../../lib/ranking-series"
import { patchChangesQuery, patchReleasesQuery, type PatchRelease } from "../../lib/updates-api"

export type RankedComparison = RankingComparison<PatchRelease>
export type RankedPatch = RankingPatch<PatchRelease>

const NO_PATCHES: readonly RankedPatch[] = []

/**
 * The ranked page's data: the market's captures, what they can be compared across, the comparison in force and what its
 * patches did to each hero. The market has a parameter of its own (`board`): the Wiki's catalog knows one market so
 * far, while the boards may cover others.
 */
export function useRanked() {
  const scope = useWikiContext()
  const [params, setParams] = useSearchParams()
  const asked = params.get("board") ?? scope.region
  const own = useQuery(rankingSeriesQuery(asked))
  const markets = own.data?.markets ?? []
  // A market without captures, such as the catalog's own before its first one, gives way to one that has them.
  const region =
    markets.length && !markets.some((market) => market.regionCode === asked) ? markets[0]!.regionCode : asked
  const other = useQuery({ ...rankingSeriesQuery(region), enabled: region !== asked })
  const query = region === asked ? own : other
  const series = query.data

  const releases = useQuery(patchReleasesQuery(scope))
  const catalog = useQuery(heroCatalogQuery(scope))
  const patches = useMemo(() => marketPatches(releases.data ?? [], region), [releases.data, region])
  const comparisons = useMemo(() => (series ? rankingComparisons(series.snapshots, patches) : []), [series, patches])
  const comparison: RankedComparison | undefined =
    comparisons.find((entry) => entry.key === params.get("vs")) ?? comparisons[0]

  const between = comparison?.patches ?? NO_PATCHES
  const changes = useQueries({ queries: between.map((entry) => patchChangesQuery(scope, entry.patch, "HERO")) })
  const forms = new Map((catalog.data?.items ?? []).map((hero) => [hero.id, (hero.forms ?? []).map((form) => form.id)]))
  const kinds = patchedKinds(
    changes.map((change) => ({ rows: change.data ?? [] })),
    changeKind,
    forms,
  )
  const rows = useMemo(() => (series ? rankingRows(series, comparison) : []), [series, comparison])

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
      { replace: true, preventScrollReset: true },
    )

  return {
    region,
    markets,
    series,
    patches,
    comparisons,
    comparison,
    kinds,
    rows,
    params,
    set,
    /** The changes are read after the board, so the board does not wait for them. */
    changesPending: changes.some((change) => change.isPending),
    changesFailed: changes.some((change) => change.isError),
    pending: query.isPending || (releases.isPending && !releases.isError),
    failed: query.isError,
    retry: () => void query.refetch(),
  }
}

export type Ranked = ReturnType<typeof useRanked>
