/** The order markets are listed in, the reader's own first when it is one of them; an unknown one comes last. */
const MARKET_ORDER = ["VN", "TH", "TW", "ID"]

/** Where a market stands in that order, for sorting by. */
export function marketRank(code: string, readerRegion?: string | null) {
  if (code === readerRegion) return -1
  const index = MARKET_ORDER.indexOf(code)
  return index === -1 ? MARKET_ORDER.length : index
}

/** The captures of several markets, in that order. */
export function inMarketOrder<Entry extends { regionCode: string }>(
  entries: readonly Entry[],
  readerRegion?: string | null,
): Entry[] {
  return [...entries].sort((a, b) => marketRank(a.regionCode, readerRegion) - marketRank(b.regionCode, readerRegion))
}
