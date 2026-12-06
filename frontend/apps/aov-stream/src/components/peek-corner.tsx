import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "./stream-locale"
import "./peek-corner.css"

/**
 * The turned-down corner of something that opens a quick look in place, such as a match of a bracket or of a table:
 * the corner lifts as it is pointed at or focused, as a page is lifted to see under it. It stands in the top right
 * corner of the nearest positioned box, which says in its own words what pressing it does.
 */
export function PeekCorner() {
  return <span className="peek-corner" aria-hidden="true" />
}

/**
 * What the turned-down corner means: the corner drawn, then how it opens, as the layout does it: pointed at on a wide
 * screen, tapped on a phone. Inside a legend it is one of its entries; `alone`, it is a line of its own under the part
 * whose matches have the corner.
 */
export function PeekHint({ alone = false }: { alone?: boolean }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const Line = alone ? "p" : "span"
  return (
    <Line className="peek-hint" data-alone={alone || undefined}>
      <span className="peek-hint-mark" aria-hidden="true" />
      {compact
        ? text("Chạm vào trận có góc gấp để xem nhanh", "Tap a match with a folded corner for a quick look")
        : text("Trỏ vào trận có góc gấp để xem nhanh", "Point at a match with a folded corner for a quick look")}
    </Line>
  )
}
