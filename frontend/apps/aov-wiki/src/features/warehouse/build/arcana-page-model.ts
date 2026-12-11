import { ARCANA_PAGE_COLORS, fitArcanaPage, type ArcanaColorOf, type ArcanaPiece } from "@aov/ui/lib/arcana-page"
import { arcanaSymbolRank } from "@aov/ui/lib/arcana-symbols"
import { ITEM_STATS } from "@aov/ui/lib/item-description"

/** What the page needs to know of an arcana. */
export type PageArcana = {
  code: string
  color: string
  stats: { key: string; value: number; unit: string | null }[]
}

export type PageTotal = { key: string; unit: string | null; value: number }

/** The color of each arcana of the pool by its code, as the shared page rules ask for it. */
export function colorsOf(arcana: readonly PageArcana[]): ArcanaColorOf {
  const colors = new Map(arcana.map((entry) => [entry.code, entry.color]))
  return (code) => colors.get(code)
}

/**
 * The pieces in the game's color order, red, purple then green; within a color, arcana that look alike together in the
 * game's order of their pictures, then in the order their pieces were placed.
 */
export function byColor(page: readonly ArcanaPiece[], arcana: readonly PageArcana[]) {
  const rank = (piece: ArcanaPiece) => {
    const index = ARCANA_PAGE_COLORS.findIndex((color) => color === arcana.find((e) => e.code === piece.id)?.color)
    return index < 0 ? ARCANA_PAGE_COLORS.length : index
  }
  const look = (piece: ArcanaPiece) => {
    const entry = arcana.find((candidate) => candidate.code === piece.id)
    return arcanaSymbolRank(
      entry?.color,
      entry?.stats.map((stat) => stat.key),
    )
  }
  return page
    .map((piece, order) => ({ piece, order, rank: rank(piece), look: look(piece) }))
    .sort((a, b) => a.rank - b.rank || a.look - b.look || a.order - b.order)
    .map(({ piece }) => piece)
}

/**
 * The page as the address keeps it: `code*count` joined by commas, a single piece without its count. Read back, an
 * unknown code is dropped and a color never holds more than its slots, so an edited link cannot overfill the page.
 */
export function writeArcanaPage(page: readonly ArcanaPiece[]) {
  return page.map((piece) => (piece.count === 1 ? piece.id : `${piece.id}*${piece.count}`)).join(",")
}

export function readArcanaPage(value: string | null, arcana: readonly PageArcana[]): ArcanaPiece[] {
  const pieces = (value ?? "").split(",").flatMap((part) => {
    const [code = "", count = "1"] = part.trim().split("*")
    const amount = Number.parseInt(count, 10)
    return code && Number.isFinite(amount) ? [{ id: code, count: amount }] : []
  })
  return fitArcanaPage(pieces, colorsOf(arcana))
}

const STAT_ORDER = ITEM_STATS.map((stat) => stat.code)

/** The page's stats added up, one line per stat and unit, in the order the shared stat list gives them. */
export function pageTotals(page: readonly ArcanaPiece[], arcana: readonly PageArcana[]): PageTotal[] {
  const totals = new Map<string, PageTotal>()
  for (const piece of page) {
    for (const stat of arcana.find((entry) => entry.code === piece.id)?.stats ?? []) {
      const unit = stat.unit === "%" || stat.unit === "PERCENT" ? "%" : stat.unit
      const id = `${stat.key}|${unit ?? ""}`
      const total = totals.get(id) ?? { key: stat.key, unit, value: 0 }
      totals.set(id, { ...total, value: total.value + stat.value * piece.count })
    }
  }
  const rank = (key: string) => (STAT_ORDER.includes(key) ? STAT_ORDER.indexOf(key) : STAT_ORDER.length)
  return [...totals.values()]
    .map((total) => ({ ...total, value: Math.round(total.value * 1000) / 1000 }))
    .sort((a, b) => rank(a.key) - rank(b.key) || a.key.localeCompare(b.key) || (a.unit ? 1 : 0) - (b.unit ? 1 : 0))
}
