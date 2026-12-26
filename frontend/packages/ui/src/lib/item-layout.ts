/** What tells the shop groups an item is sold in: its own, and those the shop also places it in. */
export interface ItemLayoutEntry {
  content: { categoryCode?: string | null; shopPositions?: readonly { categoryCode: string }[] | null }
}

export function itemMatchesCategory(entry: ItemLayoutEntry, category: string) {
  return (
    entry.content.categoryCode === category ||
    !!entry.content.shopPositions?.some((position) => position.categoryCode === category)
  )
}
