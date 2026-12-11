import type { CSSProperties } from "react"
import "./more-rows.css"

/**
 * Rows on their way at the end of a list, about as tall as its own, for the placeholder of InfiniteScroll: a reader
 * who reaches the end first sees them coming, and the footer stays out of sight until the list is whole.
 */
export function MoreRows({ count = 3, height = 72 }: { count?: number; height?: number }) {
  return (
    <div className="hub-more-rows" style={{ "--more-row-height": `${height}px` } as CSSProperties}>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="hub-skeleton hub-more-row" />
      ))}
    </div>
  )
}
