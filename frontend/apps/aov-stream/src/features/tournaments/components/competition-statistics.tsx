import { useMemo, useState } from "react"
import { useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { countGames, feedScope, gameFeed } from "../../../lib/game-feed"
import { heroRecords } from "../../../lib/hero-model"
import { statsBehind, statsPanel } from "../../../lib/statistics-routes"
import { lineupsQuery } from "../../../lib/tournament-api"
import { HeroGlances } from "./hero-glances"
import type { StatsData } from "./stats-data"
import { StatsOverview } from "./stats-overview"
import { StatsPanel } from "./stats-panel"
import { usePanelPage } from "./stats-panel-page"
import "./competition-statistics.css"

/** The published games of a competition and what they add up to, for the period the address names. */
function useStatsData(view: CompetitionView, scope: string | null | undefined) {
  const lineups = useQuery(lineupsQuery(view.id))
  const whole = useMemo(() => (lineups.data ? gameFeed(view, lineups.data) : null), [view, lineups.data])
  const data = useMemo((): StatsData | null => {
    if (!whole) return null
    const { feed, period } = feedScope(whole, scope ?? null)
    return { view: whole.view, whole, feed, period, counted: countGames(feed.games), records: heroRecords(feed) }
  }, [whole, scope])
  return { data, lineups }
}

/**
 * The statistics as the reader left them under what is open over them: the address they last stood on with nothing
 * open, in this competition, or, where they came straight to a panel, the statistics its address leaves behind it.
 * They count what the panel counts.
 */
function useBehind(view: CompetitionView, params: URLSearchParams) {
  const [kept, keep] = useState<{ id: string; search: string } | null>(null)
  const open = statsPanel(params) !== null
  const search = params.toString()
  if (!open && params.get("tab") === "stats" && (kept?.id !== view.id || kept.search !== search))
    keep({ id: view.id, search })
  const left = open && kept?.id === view.id ? kept.search : null
  const scope = params.get("in")
  return useMemo(() => {
    const behind = new URLSearchParams(left ?? statsBehind(view.id, params).split("?")[1])
    if (scope) behind.set("in", scope)
    else behind.delete("in")
    return { params: behind, address: `/competitions/${encodeURIComponent(view.id)}?${behind}` }
  }, [view.id, params, left, scope])
}

/**
 * The statistics of a competition: one page of its heroes, its teams and what it is remembered by, with the list of
 * every hero opening in place. One hero, one team and the search of its games open in a panel over it. Everything is
 * worked out from the published games, so every number leads to the games it counts.
 */
export function CompetitionStatisticsTab({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const [params] = useSearchParams()
  const { data, lineups } = useStatsData(view, params.get("in"))
  const behind = useBehind(view, params)
  if (!data)
    return lineups.isError ? (
      <div className="hub-state" role="alert">
        <h2>{text("Chưa tải được thống kê", "The statistics could not be loaded")}</h2>
        <button type="button" className="cp-button" onClick={() => void lineups.refetch()}>
          {text("Thử lại", "Retry")}
        </button>
      </div>
    ) : (
      <div className="tn-comp-skeleton" role="status" aria-label={text("Đang tải thống kê…", "Loading statistics…")}>
        <span className="hub-skeleton" data-shape="rows" />
      </div>
    )
  return <StatsPage data={data} params={params} behind={behind} />
}

function StatsPage({
  data,
  params,
  behind,
}: {
  data: StatsData
  params: URLSearchParams
  behind: { params: URLSearchParams; address: string }
}) {
  const page = usePanelPage(data, params)
  return (
    <HeroGlances data={data}>
      <div className="tn-stats">
        <StatsOverview data={data} params={behind.params} />
      </div>
      <StatsPanel data={data} page={page} behind={behind.address} />
    </HeroGlances>
  )
}
