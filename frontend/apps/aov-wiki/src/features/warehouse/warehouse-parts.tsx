import type { ReactNode } from "react"
import { arcanaSymbol, type ArcanaSymbol } from "@aov/ui/lib/arcana-symbols"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import type { ArcanaColor, WarehouseArcana } from "./use-item-catalog"
import { WarehouseArtwork } from "./warehouse-artwork"
import type { PublishedWarehouseRecord } from "../../lib/warehouse-types"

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

/** The game's own gem stands for its color, so the page needs no color of its own for it. */
export function ArcanaColorArt({ color, entries }: { color: ArcanaColor; entries: PublishedWarehouseRecord[] }) {
  const sample = entries
    .filter((entry): entry is WarehouseArcana => entry.kind === "arcana" && entry.content.color === color)
    .sort((a, b) => b.content.tier - a.content.tier || a.code.localeCompare(b.code))[0]
  return sample ? <WarehouseArtwork entry={sample} kind="arcana" className="wiki-warehouse-chip-art" /> : null
}

const ARCANA_SYMBOL_NAMES: Record<ArcanaSymbol, [string, string]> = {
  crown: ["Vương miện", "Crown"],
  sigil: ["Ấn phép", "Sigil"],
  feather: ["Lông vũ", "Feather"],
  sword: ["Kiếm", "Sword"],
  drop: ["Giọt máu", "Blood drop"],
  heart: ["Trái tim", "Heart"],
  bolt: ["Tia chớp", "Lightning"],
}

/** The symbol at the heart of an arcana's picture, by its name. */
export function arcanaSymbolName(symbol: ArcanaSymbol, locale: string) {
  return wikiText(locale, ...ARCANA_SYMBOL_NAMES[symbol])
}

/**
 * The picture a symbol of one color stands for. It is the tier I one: the symbol is the same in every tier, and the
 * lowest tier is the one every kind of arcana has.
 */
export function ArcanaSymbolArt({
  color,
  symbol,
  entries,
}: {
  color: ArcanaColor
  symbol: ArcanaSymbol
  entries: PublishedWarehouseRecord[]
}) {
  const sample = entries
    .filter(
      (entry): entry is WarehouseArcana =>
        entry.kind === "arcana" && entry.content.color === color && arcanaSymbol(entry.content) === symbol,
    )
    .sort((a, b) => a.content.tier - b.content.tier || a.code.localeCompare(b.code))[0]
  return sample ? <WarehouseArtwork entry={sample} kind="arcana" className="wiki-warehouse-chip-art" /> : null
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
