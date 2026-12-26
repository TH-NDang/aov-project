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
