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

interface ShelvedItem {
  id: string
  content: { shopPositions?: ShopPlace[] }
}

/**
 * The items of an update at the rows its shop shows them in. The update records a place only for the items it adds or
 * moves, so the places the other items carry are still today's and can name the same row (ADR-052).
 */
export function shelvedByUpdate<T extends ShelvedItem>(
  updated: readonly T[],
  today: readonly ShelvedItem[],
  order: readonly string[],
): T[] {
  const placesOf = (item: ShelvedItem) => item.content.shopPositions ?? []
  const soldToday = new Set(today.map((item) => item.id))
  const stays = new Set(updated.map((item) => item.id))
  const groups = updatedShop(
    today.map((item) => ({ id: item.id, places: placesOf(item) })),
    [
      ...updated.map((item) => ({
        id: item.id,
        kind: soldToday.has(item.id) ? undefined : "ADDED",
        places: placesOf(item),
      })),
      ...today.filter((item) => !stays.has(item.id)).map((item) => ({ id: item.id, kind: "REMOVED" })),
    ],
    order,
  )
  if (!groups.length) return [...updated]

  const columnsOf = new Map(groups.map((group) => [group.category, group.columns]))
  return updated.map((item) => {
    const shopPositions = placesOf(item).map((place) => {
      const cells = place.column === null ? undefined : columnsOf.get(place.categoryCode)?.[place.column]
      const row = cells?.findIndex((ids) => ids.includes(item.id)) ?? -1
      return row < 0 ? place : { ...place, row }
    })
    return { ...item, content: { ...item.content, shopPositions } }
  })
}
