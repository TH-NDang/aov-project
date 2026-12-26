/** What a recipe reads of an item. */
export interface RecipeItem {
  id: string
  content: {
    price?: number | null
    components: readonly { itemId: string; quantity: number }[]
  }
}

export interface RecipeNode<T> {
  /** The part, or undefined for one the catalog does not hold. */
  item: T | undefined
  parts: RecipeNode<T>[]
  /** How many parts stand at the foot of it, which is the room it takes in a row. */
  leaves: number
}

/** A recipe in the game is two steps deep; one more stands for a slip in the data without running on. */
const DEEPEST = 3

/**
 * An item's recipe down to its cheapest parts, a part needed twice standing twice, and the gold still to pay once its
 * parts are bought: null where a price is missing or the parts already cost more than the item.
 */
export function recipeTree<T extends RecipeItem>(item: T, byId: ReadonlyMap<string, T>) {
  const partsOf = (whole: T, depth: number): RecipeNode<T>[] =>
    whole.content.components.flatMap(({ itemId, quantity }) => {
      const part = byId.get(itemId)
      const parts = part && depth < DEEPEST ? partsOf(part, depth + 1) : []
      const leaves = parts.reduce((sum, node) => sum + node.leaves, 0) || 1
      return Array.from({ length: Math.max(1, quantity) }, () => ({ item: part, parts, leaves }))
    })
  const parts = partsOf(item, 1)
  const spent = parts.reduce<number | null>((sum, { item: part }) => {
    const price = part?.content.price
    return sum === null || price == null ? null : sum + price
  }, 0)
  const price = item.content.price
  const fee = parts.length && price != null && spent !== null && spent <= price ? price - spent : null
  return { parts, fee }
}
