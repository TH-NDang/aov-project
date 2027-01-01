import { useWikiContext, useWikiText } from "../context/wiki-context"
import { changeWay, isRate, type RankingMeasure } from "../lib/ranking-series"
import { ChangeKindMark } from "./change-tag"
import "./ranking-change.css"

/** Which way a figure went, in the mark a hero page gives a buff (a red rising line) and a nerf (a green falling one). */
export function WayMark({ way }: { way: "up" | "down" }) {
  return (
    <span className="wiki-way-mark">
      <ChangeKindMark kind={way === "up" ? "BUFF" : "NERF"} size={16} />
    </span>
  )
}

/**
 * How much a ranked figure moved between two captures: the mark of its way, then the amount in the text's own ink. A
 * rate moves in percentage points and any other figure in percent. A move too small to mean anything reads as the same.
 * `strong` is for a list in the order of its moves.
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
          <WayMark way={way} />
          <span className="sr-only">{way === "up" ? text("tăng ", "up ") : text("giảm ", "down ")}</span>
        </>
      )}
      {way ? `${amount}${unit}` : "="}
    </span>
  )
}
