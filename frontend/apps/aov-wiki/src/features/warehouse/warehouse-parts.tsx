import type { ReactNode } from "react"
import { ArcanaMark } from "@aov/ui/components/arcana-mark"
import type { ArcanaSymbol } from "@aov/ui/lib/arcana-symbols"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import type { ArcanaColor } from "./use-item-catalog"

const ROMAN_TIERS = ["I", "II", "III"]
/** A tier as the game writes it. */
export const romanTier = (tier: number) => ROMAN_TIERS[tier - 1] ?? String(tier)

const ARCANA_COLOR_NAMES: Record<ArcanaColor, [string, string]> = {
  RED: ["Đỏ", "Red"],
  PURPLE: ["Tím", "Purple"],
  GREEN: ["Xanh", "Green"],
}

export function arcanaColorName(color: ArcanaColor, locale: string) {
  return wikiText(locale, ...ARCANA_COLOR_NAMES[color])
}

/** A color's mark: the game's gem drawn on the game's arcana disc, so the page needs no color of its own for it. */
export function ArcanaColorArt({ color }: { color: ArcanaColor }) {
  return <ArcanaMark color={color} className="wiki-warehouse-chip-art" />
}

/** The mark of the arcana of one color that look alike: their shared symbol and line pattern, drawn as the game does. */
export function ArcanaSymbolArt({ color, symbol }: { color: ArcanaColor; symbol: ArcanaSymbol }) {
  return <ArcanaMark color={color} symbol={symbol} className="wiki-warehouse-chip-art" />
}

/** The heading of one group of a catalog: its name, how many entries it holds and a control for the group, if any. */
export function GroupHeading({ title, count, aside }: { title: string; count: number; aside?: ReactNode }) {
  const heading = (
    <h2 className="wiki-warehouse-heading">
      {title}
      <small>{count}</small>
    </h2>
  )
  if (!aside) return heading
  return (
    <div className="wiki-warehouse-heading-row">
      {heading}
      {aside}
    </div>
  )
}

/** A group readers rarely need, kept to one line until they ask for it. */
export function FoldedGroup({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string
  count: number
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const { locale } = useWikiContext()
  return (
    <section className="wiki-warehouse-fold" data-open={open || undefined} aria-label={title}>
      <h2>
        <button type="button" aria-expanded={open} onClick={onToggle}>
          <WikiIcon name="chevronRight" size={18} />
          {title}
          <small>{count}</small>
          <span>{open ? wikiText(locale, "Thu gọn", "Collapse") : wikiText(locale, "Mở danh sách", "Expand")}</span>
        </button>
      </h2>
      {open && children}
    </section>
  )
}

export function EmptyGroup() {
  const { locale } = useWikiContext()
  return (
    <p className="wiki-warehouse-catalog-empty" role="status">
      {wikiText(locale, "Không có mục phù hợp với bộ lọc này.", "No entries match these filters.")}
    </p>
  )
}
