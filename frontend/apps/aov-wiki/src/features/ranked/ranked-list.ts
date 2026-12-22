import { RANKING_FIGURE_KEYS, RANKING_RATES, type RankingMeasure, type RankingSort } from "../../lib/ranking-series"

/** How the list is shown: rates or per-match figures as a table, the two that matter most as a chart, or by market. */
export const RANKED_VIEWS = ["rates", "figures", "map", "markets"] as const
export type RankedView = (typeof RANKED_VIEWS)[number]

export const VIEW_NAMES: Record<RankedView, [string, string]> = {
  rates: ["Tỷ lệ", "Rates"],
  figures: ["Mỗi trận", "Per match"],
  map: ["Biểu đồ", "Chart"],
  markets: ["Khu vực", "Regions"],
}

/** The columns of a table view after the hero's name. */
export const viewMeasures = (view: RankedView): readonly RankingMeasure[] =>
  view === "figures" ? RANKING_FIGURE_KEYS : RANKING_RATES

/** What a view can be sorted by, its own order first. */
export const viewSorts = (view: RankedView): readonly RankingSort[] =>
  view === "figures" ? RANKING_FIGURE_KEYS : ["tier", ...RANKING_RATES]

/** The order of the list, as its address writes it: `winRate`, or `-winRate` from the lowest. */
export function readSort(value: string | null, view: RankedView): { sort: RankingSort; ascending: boolean } {
  const ascending = !!value?.startsWith("-")
  const key = value?.replace(/^-/, "")
  const known = viewSorts(view)
  const sort = known.find((entry) => entry === key)
  return sort ? { sort, ascending } : { sort: known[0]!, ascending: false }
}

export const writeSort = (sort: RankingSort, ascending: boolean, view: RankedView) =>
  sort === viewSorts(view)[0] && !ascending ? null : `${ascending ? "-" : ""}${sort}`
