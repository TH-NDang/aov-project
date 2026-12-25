import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { Link } from "react-router"
import { MarketHeading } from "../../components/market-heading"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { captureSpan } from "../../lib/board-week"
import type { RankingBlend } from "../../lib/ranking-blend"
import {
  MEASURE_NAMES,
  measureText,
  RANKING_FIGURE_KEYS,
  RANKING_RATES,
  type RankingRow,
} from "../../lib/ranking-series"
import "./ranked-blend-panel.css"

/** One hero over all markets: its tier and every figure, the blend first and then each market in a column of its own. */
export function RankedBlendPanel({
  row,
  blend,
  compact,
  path,
}: {
  row: RankingRow
  blend: RankingBlend
  compact: boolean
  path?: string
}) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const columns = [
    { key: "all", name: text("Tất cả", "All"), day: undefined, row },
    ...blend.markets.map(({ regionCode, capture }) => ({
      key: regionCode,
      name: <MarketHeading code={regionCode} />,
      day: compact ? undefined : captureSpan(capture),
      row: row.markets?.get(regionCode),
    })),
  ]
  return (
    <div className="wiki-ranked-blend-panel">
      <table>
        <thead>
          <tr>
            <td />
            {columns.map((column) => (
              <th key={column.key} scope="col">
                {column.name}
                {column.day && <small>{column.day}</small>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Tier</th>
            {columns.map((column) => (
              <td key={column.key}>
                {column.row?.tier ? <HeroTierMark tier={column.row.tier.tier} size={18} /> : "—"}
              </td>
            ))}
          </tr>
          {[...RANKING_RATES, ...RANKING_FIGURE_KEYS].map((key) => (
            <tr key={key}>
              <th scope="row">{text(...MEASURE_NAMES[key].short)}</th>
              {columns.map((column) => (
                <td key={column.key}>{measureText(key, column.row?.now[key] ?? null, locale)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {path && (
        <Link to={href(path)}>
          {text("Trang tướng", "Hero page")}
          <WikiIcon name="arrow" size={16} />
        </Link>
      )}
    </div>
  )
}
