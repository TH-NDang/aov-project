import { ARCANA_PAGE_COLORS, fitArcanaPage, type ArcanaColorOf, type ArcanaPiece } from "@aov/ui/lib/arcana-page"
import { arcanaSymbolRank } from "@aov/ui/lib/arcana-symbols"
import type { ArcanaStatsOf } from "@aov/ui/lib/arcana-totals"
import type { PublishedWarehouseRecord } from "../../../lib/warehouse-types"
import type { WarehouseArcana } from "../use-item-catalog"

/** What the page needs to know of an arcana. */
export type PageArcana = {
  code: string
  color: string
  stats: { key: string; value: number; unit: string | null }[]
}

/** The arcana a page is built from: the top tier alone, as lower tiers only stand in until a player owns it. */
export function pageArcanaOf(entries: PublishedWarehouseRecord[]) {
  const records = entries.filter((entry): entry is WarehouseArcana => entry.kind === "arcana")
  const tier = Math.max(0, ...records.map((entry) => entry.content.tier))
  const pool = records.filter((entry) => entry.content.tier === tier)
  const arcana: PageArcana[] = pool.map((entry) => ({
    code: entry.code,
    color: entry.content.color,
    stats: entry.content.stats,
  }))
  return { tier, pool, arcana }
}

/** The color of each arcana of the pool by its code, as the shared page rules ask for it. */
export function colorsOf(arcana: readonly PageArcana[]): ArcanaColorOf {
  const colors = new Map(arcana.map((entry) => [entry.code, entry.color]))
  return (code) => colors.get(code)
}

/** The stats of each arcana of the pool by its code, for `arcanaPageTotals`. */
export function statsOf(arcana: readonly PageArcana[]): ArcanaStatsOf {
  const stats = new Map(arcana.map((entry) => [entry.code, entry.stats]))
  return (code) => stats.get(code)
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
