import { useState, type ReactNode } from "react"
import { MarketHeading } from "../../components/market-heading"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { captureSpan } from "../../lib/board-week"
import { marketSpread, type BlendedMarket } from "../../lib/ranking-blend"
import { MEASURE_NAMES, measureText, RANKING_RATES, type RankingRate, type RankingRow } from "../../lib/ranking-series"
import type { HeroLink } from "../../lib/use-hero-links"
import { RankedFace } from "./ranked-hero"
import { ViewSwitch } from "../../components/view-switch"
import "./ranked-markets.css"

/**
 * One rate of every hero in each blended market, side by side, with the widest gap between two of them. The captures
 * can be days apart, so each market's heading carries its own days where there is room for them.
 */
export function RankedMarkets({
  rows,
  markets,
  links,
  compact,
  onOpen,
}: {
  rows: readonly RankingRow[]
  markets: readonly BlendedMarket[]
  links: ReadonlyMap<string, HeroLink>
  compact: boolean
  onOpen: (heroId: string) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [rate, setRate] = useState<RankingRate>("winRate")
  const [sort, setSort] = useState("gap")
  const lines = rows.map((row) => {
    const spread = marketSpread(row, rate)
    return {
      row,
      each: markets.map(({ regionCode }) => row.markets?.get(regionCode)?.now[rate] ?? null),
      gap: spread && spread.high - spread.low,
    }
  })
  const place = markets.findIndex((market) => market.regionCode === sort)
  const key = (line: (typeof lines)[number]) => (place < 0 ? line.gap : line.each[place]) ?? -1
  lines.sort((a, b) => key(b) - key(a) || a.row.heroCode.localeCompare(b.row.heroCode))
  const heading = (value: string, name: ReactNode, day?: string) => (
    <th key={value} scope="col" aria-sort={sort === value ? "descending" : undefined}>
      <button type="button" onClick={() => setSort(value)}>
        <span>
          {name}
          <WikiIcon name="chevron" size={14} />
        </span>
        {day && <small>{day}</small>}
      </button>
    </th>
  )
  return (
    <div className="wiki-ranked-markets-frame">
      <ViewSwitch
        label={text("Chỉ số so sánh", "The rate compared")}
        options={RANKING_RATES.map((value) => ({ value, label: text(...MEASURE_NAMES[value].name) }))}
        value={rate}
        onChange={setRate}
      />
      <table className="wiki-ranked-markets">
        <thead>
          <tr>
            <th scope="col">{text("Tướng", "Hero")}</th>
            {markets.map(({ regionCode, capture }) =>
              heading(regionCode, <MarketHeading code={regionCode} />, compact ? undefined : captureSpan(capture)),
            )}
            {heading("gap", text("Chênh", "Gap"))}
          </tr>
        </thead>
        <tbody>
          {lines.map(({ row, each, gap }) => (
            <tr key={row.heroId} onClick={() => onOpen(row.heroId)}>
              <th scope="row">
                <button type="button" onClick={(event) => (event.stopPropagation(), onOpen(row.heroId))}>
                  <RankedFace link={links.get(row.heroId)} code={row.heroCode} size={compact ? 24 : 32} />
                  <span>{links.get(row.heroId)?.name ?? row.heroCode}</span>
                </button>
              </th>
              {each.map((value, at) => (
                <td
                  key={markets[at]!.regionCode}
                  data-top={gap && value === Math.max(...each.map((other) => other ?? 0)) ? "" : undefined}
                >
                  {measureText(rate, value, locale)}
                </td>
              ))}
              <td>
                {gap === null
                  ? "—"
                  : gap.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
