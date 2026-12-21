/** A place in one group of the in-game shop, its row and column counted from 0. */
export interface ShopPlace {
  categoryCode: string
  row: number | null
  column: number | null
  /** The list that shows the item there, such as one role's; null when every list does. */
  variant?: string | null
}

/** An item as the shop sells it today, before the update. */
export interface SoldItem {
  id: string
  places: readonly ShopPlace[]
}

/** What an update does to an item of the shop: the kind of its change, and where the update puts it, when recorded. */
export interface ShopChange {
  id: string
  kind?: string | null
  places?: readonly ShopPlace[]
}

export interface UpdatedShopGroup {
  category: string
  /** Each column from top to bottom; a cell holds more than one item when each role sees its own there. */
  columns: string[][][]
  /** The items the update adds to this group. */
  added: string[]
}

type Spot = ShopPlace & { row: number; column: number }

const spotsOf = (places: readonly ShopPlace[], category: string) =>
  places.filter(
    (place): place is Spot => place.categoryCode === category && place.row !== null && place.column !== null,
  )

/** The added items' spots and those the update moves stand at their own rows; the rest keep their order around them. */
function fill(fixed: ReadonlyMap<number, string[]>, rest: readonly string[]) {
  const cells: string[][] = []
  const waiting = [...rest]
  const open = new Map(fixed)
  while (open.size || waiting.length) {
    const next = open.get(cells.length)
    if (next) {
      open.delete(cells.length)
      cells.push(next)
    } else if (waiting.length) cells.push([waiting.shift()!])
    else {
      // Nothing is left to stand above the last of them, so they close up.
      for (const row of [...open.keys()].sort((a, b) => a - b)) cells.push(open.get(row)!)
      open.clear()
    }
  }
  return cells
}

/**
 * The shop as an update leaves it, drawn from today's shop: without the items it takes out, with the new ones at their
 * recorded places. Only the groups that gain an item come back, in the shop's order.
 */
export function updatedShop(
  sold: readonly SoldItem[],
  changes: readonly ShopChange[],
  order: readonly string[],
): UpdatedShopGroup[] {
  const added = changes.filter((change) => change.kind === "ADDED" && change.places?.length)
  const removed = new Set(changes.filter((change) => change.kind === "REMOVED").map((change) => change.id))
  const recorded = new Map(changes.map((change) => [change.id, change.places]))
  const isNew = new Set(added.map((change) => change.id))
  const kept = sold.filter((item) => !removed.has(item.id) && !isNew.has(item.id))

  return order.flatMap((category) => {
    const arrivals = added.filter((change) => spotsOf(change.places ?? [], category).length)
    if (!arrivals.length) return []

    const fixed: { id: string; spot: Spot }[] = arrivals.flatMap((change) =>
      spotsOf(change.places ?? [], category).map((spot) => ({ id: change.id, spot })),
    )
    const rest: { id: string; spot: Spot }[] = []
    for (const item of kept) {
      const today = spotsOf(item.places, category)
      const places = recorded.get(item.id)
      for (const spot of places?.length ? spotsOf(places, category) : today) {
        const moved = !today.some((place) => place.row === spot.row && place.column === spot.column)
        ;(moved ? fixed : rest).push({ id: item.id, spot })
      }
    }

    const width = Math.max(...[...fixed, ...rest].map(({ spot }) => spot.column)) + 1
    const columns = Array.from({ length: width }, (_, column) => {
      const rows = new Map<number, string[]>()
      for (const { id, spot } of fixed)
        if (spot.column === column) rows.set(spot.row, [...(rows.get(spot.row) ?? []), id])
      return fill(
        rows,
        rest
          .filter(({ spot }) => spot.column === column)
          .sort((a, b) => a.spot.row - b.spot.row)
          .map(({ id }) => id),
      )
    })
    return [{ category, columns, added: arrivals.map((change) => change.id) }]
  })
}
