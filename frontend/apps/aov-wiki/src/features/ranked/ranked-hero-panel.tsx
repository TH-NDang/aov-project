import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router"
import { RankingChange } from "../../components/ranking-change"
import { RankingMarketsTable } from "../../components/ranking-markets-table"
import { RankingTrend } from "../../components/ranking-trend"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroRankingMarketsQuery } from "../../lib/hero-api"
import {
  MEASURE_NAMES,
  measureText,
  RANKING_FIGURE_KEYS,
  RANKING_RATES,
  type RankingMeasure,
  type RankingRow,
} from "../../lib/ranking-series"
import { useHeroTrendPatches } from "../../lib/use-trend-patches"
import { ViewSwitch } from "../../components/view-switch"
import type { Ranked } from "./use-ranked"
import "./ranked-hero-panel.css"

/**
 * One hero in full: a figure's trend over the captures with the patches that changed the hero, every figure before and
 * after the comparison, and the same hero in the other markets when more than one is read. A press on a figure draws
 * its trend.
 */
export function RankedHeroPanel({
  row,
  ranked,
  compact,
  path,
}: {
  row: RankingRow
  ranked: Pick<Ranked, "series" | "patches" | "region" | "markets">
  compact: boolean
  /** The hero's own page. */
  path?: string
}) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const [measure, setMeasure] = useState<RankingMeasure>("winRate")
  const { series, region } = ranked
  const several = ranked.markets.length > 1
  const markets = useQuery({ ...heroRankingMarketsQuery(row.heroId), enabled: several })
  const patches = useHeroTrendPatches(row.heroId, ranked.patches)
  const hero = series?.heroes.find((entry) => entry.heroId === row.heroId)
  if (!series || !hero) return null
  const write = (key: RankingMeasure, value: number | null) => measureText(key, value, locale, true)

  return (
    <div className="wiki-ranked-panel">
      <div className="wiki-ranked-panel-trend">
        <ViewSwitch
          label={text("Chỉ số của biểu đồ", "The figure drawn")}
          options={RANKING_RATES.map((key) => ({
            value: key as RankingMeasure,
            label: text(...MEASURE_NAMES[key].short),
          }))}
          value={measure}
          onChange={setMeasure}
        />
        <RankingTrend
          measure={measure}
          snapshots={series.snapshots}
          values={hero[measure]}
          patches={patches}
          height={compact ? 196 : 264}
        />
      </div>
      <ul className="wiki-ranked-panel-figures" aria-label={text("Mọi chỉ số", "Every figure")}>
        {[...RANKING_RATES, ...RANKING_FIGURE_KEYS].map((key) => (
          <li key={key}>
            <button type="button" aria-pressed={key === measure} onClick={() => setMeasure(key)}>
              <span>{text(...MEASURE_NAMES[key].name)}</span>
              <span className="wiki-ranked-panel-before">
                {row.before[key] !== null && row.change[key] !== null && write(key, row.before[key])}
              </span>
              <b>{write(key, row.now[key])}</b>
              <RankingChange measure={key} change={row.change[key]} />
            </button>
          </li>
        ))}
        {row.gameTier && (
          <li className="wiki-ranked-panel-game">
            <span>{text("Bậc trong game", "The game's own tier")}</span>
            <b>{row.gameTier}</b>
          </li>
        )}
      </ul>
      {several && markets.data && <RankingMarketsTable markets={markets.data.markets} region={region} />}
      {path && (
        <Link className="wiki-ranked-panel-more" to={href(path)}>
          {text("Trang tướng", "Hero page")}
          <WikiIcon name="arrow" size={16} />
        </Link>
      )}
    </div>
  )
}
