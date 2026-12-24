import { MARKET_ORDER, marketRank } from "./market-order.ts"
import type { SkinMarkets } from "./skin-api"

/**
 * What sets a skin apart for a reader of one market: that market never got it, or no other market has it. The second is
 * said only once every other market the Wiki follows is known to have never got it; one nobody has checked may have it.
 */
export const MARKET_MARKS = ["not-here", "only-here"] as const
export type MarketMark = (typeof MARKET_MARKS)[number]

export function isMarketMark(value: string): value is MarketMark {
  return (MARKET_MARKS as readonly string[]).includes(value)
}

/** The mark of a skin for a reader of this market, or null when nothing recorded sets it apart. */
export function marketMark(markets: SkinMarkets | null | undefined, region: string): MarketMark | null {
  if (!markets) return null
  if (markets.notReleased.includes(region)) return "not-here"
  if (!markets.released.includes(region)) return null
  return MARKET_ORDER.every((code) => code === region || markets.notReleased.includes(code)) ? "only-here" : null
}

/** The marks some of these skins carry, for the filter to offer. */
export function marketMarksOf(skins: readonly { markets?: SkinMarkets | null }[], region: string): MarketMark[] {
  const found = new Set(skins.map((skin) => marketMark(skin.markets, region)))
  return MARKET_MARKS.filter((mark) => found.has(mark))
}

/**
 * The markets to name on a skin's page, in the reader's order: those that have it and those that never got it. Null
 * while nothing is known beyond the reader's own market having it, which goes without saying.
 */
export function namedMarkets(markets: SkinMarkets | null | undefined, region: string): SkinMarkets | null {
  if (!markets) return null
  const elsewhere = [...markets.released, ...markets.notReleased].some((code) => code !== region)
  if (!elsewhere && !markets.notReleased.length) return null
  const ordered = (codes: readonly string[]) => [...codes].sort((a, b) => marketRank(a, region) - marketRank(b, region))
  return { released: ordered(markets.released), notReleased: ordered(markets.notReleased) }
}
