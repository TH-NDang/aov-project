/**
 * The markets the Wiki keeps shop facts of, in the order they are listed: the reader's own comes first when it is one
 * of them, and an unknown one last.
 */
export const MARKET_ORDER: readonly string[] = ["VN", "TH", "TW", "ID"]

/** Where a market stands in that order, for sorting by. */
export function marketRank(code: string, readerRegion?: string | null) {
  if (code === readerRegion) return -1
  const index = MARKET_ORDER.indexOf(code)
  return index === -1 ? MARKET_ORDER.length : index
}

/** The markets of that list, the reader's own first. */
export function marketsFrom(readerRegion: string): string[] {
  return [readerRegion, ...MARKET_ORDER.filter((code) => code !== readerRegion)]
}

/** The captures of several markets, in that order. */
export function inMarketOrder<Entry extends { regionCode: string }>(
  entries: readonly Entry[],
  readerRegion?: string | null,
): Entry[] {
  return [...entries].sort((a, b) => marketRank(a.regionCode, readerRegion) - marketRank(b.regionCode, readerRegion))
}
