import {
  ITEM_STAT_FILTERS,
  formatItemGrantAmount,
  formatItemStatValue,
  itemCardStats,
  type ItemReaderContent,
  type ItemStatFilterDefinition,
  type ItemTextStat,
} from "@aov/ui/lib/item-description"

/** A kind of stat an item gives, as the stat filters name it. */
export interface GivenStat {
  filter: ItemStatFilterDefinition
  /** How much of it as the game writes it, or null where it only follows another stat of the hero. */
  amount: string | null
  value: number
  /** The hero has it as long as they carry the item; an effect otherwise gives it at times, or more of it by level. */
  always: boolean
}

/** What an item gives, each kind of stat once, in the order of the stat filters. */
export function givenStats(reading: Pick<ItemReaderContent, "stats" | "granted">): GivenStat[] {
  const plain = itemCardStats(reading)
  return ITEM_STAT_FILTERS.flatMap((filter): GivenStat[] => {
    const counts = ({ key }: Pick<ItemTextStat, "key">) => !!key && filter.stats.includes(key)
    const stat = plain.find(counts)
    if (stat) return [{ filter, amount: formatItemStatValue(stat), value: stat.value ?? 0, always: true }]
    const grant = reading.granted.find(counts)
    return grant ? [{ filter, amount: formatItemGrantAmount(grant), value: grant.value ?? 0, always: false }] : []
  })
}

/** What the shelves read of an item. */
export interface ShelfItem {
  id: string
  code: string
  content: {
    price?: number | null
    components: readonly { itemId: string }[]
  }
}

/** Where an item stands: at the end of its recipes, on the way there, or bought as it is to start one. */
export type ShelfKey = "finished" | "upgraded" | "basic"

export interface Shelf<T> {
  key: ShelfKey
  items: T[]
}

/** The items another item is made of. */
export function partsOf(items: readonly ShelfItem[]): Set<string> {
  return new Set(items.flatMap((item) => item.content.components.map((part) => part.itemId)))
}

/** Sorts the items that give the most of a stat first; those that give it only at times follow. */
export function mostFirst<T extends { id: string }>(
  items: readonly T[],
  stat: string | undefined,
  given: (item: T) => readonly GivenStat[],
) {
  const first = new Map(items.map((item) => [item.id, given(item).find(({ filter }) => filter.key === stat)]))
  const always = (item: T) => Number(first.get(item.id)?.always ?? false)
  const amount = (item: T) => first.get(item.id)?.value ?? 0
  return (a: T, b: T) => always(b) - always(a) || amount(b) - amount(a)
}

/**
 * The items of a shop group on their shelves, the finished ones first, for they are what a reader looks up; each shelf
 * runs from the dearest to the cheapest. While stats are filtered on, a shelf runs from the item that gives the most of
 * the first of them, and the items that give it only at times follow. An empty shelf is left out.
 */
export function itemShelves<T extends ShelfItem>(
  items: readonly T[],
  {
    parts,
    stats = [],
    given = () => [],
  }: {
    parts: ReadonlySet<string>
    /** The stat filters on, by their keys. */
    stats?: readonly string[]
    given?: (item: T) => readonly GivenStat[]
  },
): Shelf<T>[] {
  const shelf = (item: T): ShelfKey =>
    !parts.has(item.id) ? "finished" : item.content.components.length ? "upgraded" : "basic"
  const most = mostFirst(items, stats[0], given)
  const ordered = [...items].sort(
    (a, b) => most(a, b) || (b.content.price ?? 0) - (a.content.price ?? 0) || a.code.localeCompare(b.code),
  )
  return (["finished", "upgraded", "basic"] as const).flatMap((key) => {
    const kept = ordered.filter((item) => shelf(item) === key)
    return kept.length ? [{ key, items: kept }] : []
  })
}
