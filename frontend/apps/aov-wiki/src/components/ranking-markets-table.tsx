import { marketName } from "@aov/ui/lib/locale-text"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { inMarketOrder } from "../lib/market-order"
import { MEASURE_NAMES, measureText, RANKING_RATES, type HeroRankingMarkets } from "../lib/ranking-series"
import "./ranking-markets-table.css"

/** One hero's rates in the newest capture of each market; nothing while a single market has any. */
export function RankingMarketsTable({ markets, region }: { markets: HeroRankingMarkets["markets"]; region: string }) {
  const { locale, region: home } = useWikiContext()
  const text = useWikiText()
  if (markets.length < 2) return null
  return (
    <table className="wiki-ranking-markets">
      <caption>{text("Ở các khu vực", "In each region")}</caption>
      <thead>
        <tr>
          <td />
          {RANKING_RATES.map((rate) => (
            <th key={rate} scope="col">
              {text(...MEASURE_NAMES[rate].short)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {inMarketOrder(markets, home).map((market) => (
          <tr key={market.regionCode} data-own={market.regionCode === region || undefined}>
            <th scope="row">{marketName(market.regionCode, locale)}</th>
            {RANKING_RATES.map((rate) => (
              <td key={rate}>{measureText(rate, market.hero[rate].at(-1) ?? null, locale)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
