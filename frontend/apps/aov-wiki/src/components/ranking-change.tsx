import { useWikiContext, useWikiText } from "../context/wiki-context"
import { changeWay, isRate, type RankingMeasure } from "../lib/ranking-series"
import "./ranking-change.css"

/**
 * How much a ranked figure moved between two captures: an arrow in the Wiki's colours for a rise (red) and a fall
 * (green), then the amount in the text's own ink. A rate moves in percentage points and any other figure in percent. A
 * move too small to mean anything reads as the same. `strong` is for a list in the order of its moves.
 */
export function RankingChange({
  measure,
  change,
  strong = false,
}: {
  measure: RankingMeasure
  change: number | null
  strong?: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  if (change === null) return null
  const way = changeWay(measure, change)
  const amount = Math.abs(change).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const unit = isRate(measure) ? "" : "%"
  return (
    <span className="wiki-ranking-change" data-way={way} data-strong={strong || undefined}>
      {way && (
        <>
          <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true">
            <path d={way === "up" ? "M4 .8 7.6 7H.4Z" : "M4 7.2.4 1h7.2Z"} />
          </svg>
          <span className="sr-only">{way === "up" ? text("tăng ", "up ") : text("giảm ", "down ")}</span>
        </>
      )}
      {way ? `${amount}${unit}` : "="}
    </span>
  )
}
