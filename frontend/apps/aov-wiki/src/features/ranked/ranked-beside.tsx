import { RankingChange } from "../../components/ranking-change"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { marketSpread } from "../../lib/ranking-blend"
import { isRate, type RankingMeasure, type RankingRow } from "../../lib/ranking-series"
import "./ranked-beside.css"

/**
 * What stands beside a figure in the lists: how much it moved over the comparison or, on a row that blends the markets,
 * the lowest and the highest rate among them.
 */
export function RankedBeside({ row, measure, strong }: { row: RankingRow; measure: RankingMeasure; strong?: boolean }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  if (!row.markets) return <RankingChange measure={measure} change={row.change[measure]} strong={strong} />
  const spread = isRate(measure) ? marketSpread(row, measure) : null
  if (!spread) return null
  const write = (value: number) => value.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return (
    <span className="wiki-ranked-spread">
      <span className="sr-only">{text("các khu vực từ ", "from one region to another ")}</span>
      {`${write(spread.low)}–${write(spread.high)}`}
    </span>
  )
}
