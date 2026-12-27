import {
  ITEM_STAT_FILTERS,
  itemCardStats,
  itemFilterStats,
  type ItemReaderContent,
  type ItemStatFilterDefinition,
  type ItemTextStat,
} from "@aov/ui/lib/item-description"
import type { UsualBuild } from "../../../lib/usual-build"

/** A stat an item gives, as the stat filters name it. */
export interface WareStat {
  filter: ItemStatFilterDefinition
  /** How much of it, or null for one an effect only gives at times, such as after a kill. */
  stat: ItemTextStat | null
}

/** What an item gives, each kind of stat once, in the order of the stat filters. */
export function wareStats(reading: Pick<ItemReaderContent, "stats" | "granted">): WareStat[] {
  const plain = itemCardStats(reading)
  const any = itemFilterStats(reading)
  return ITEM_STAT_FILTERS.flatMap((filter) => {
    const counts = ({ key }: Pick<ItemTextStat, "key">) => !!key && filter.stats.includes(key)
    return any.some(counts) ? [{ filter, stat: plain.find(counts) ?? null }] : []
  })
}

/** What the shop needs to know of an item to put it on the shelf. */
export interface Ware {
  id: string
  content: { tier?: number | null; price?: number | null }
}

/**
 * The items of a shop group on their shelves: the finished ones, then the parts they are made of, the dearest first.
 * With a stat chosen, only those that give it stay, the ones that give the most of it first.
 */
export function shelves<T extends Ware>(
  entries: readonly T[],
  { parts, stat, statsOf }: { parts: ReadonlySet<string>; stat: string | null; statsOf: (id: string) => WareStat[] },
) {
  const amount = (entry: T) => statsOf(entry.id).find(({ filter }) => filter.key === stat)?.stat?.value ?? 0
  const kept = entries
    .filter((entry) => !stat || statsOf(entry.id).some(({ filter }) => filter.key === stat))
    .sort(
      (a, b) =>
        (stat ? amount(b) - amount(a) : 0) ||
        (b.content.tier ?? 0) - (a.content.tier ?? 0) ||
        (b.content.price ?? 0) - (a.content.price ?? 0),
    )
  return {
    finished: kept.filter((entry) => !parts.has(entry.id)),
    parts: kept.filter((entry) => parts.has(entry.id)),
  }
}

/** An item top players hold on a hero, with the share of them who do, in percent. */
export interface UsualItem {
  id: string
  share: number
}

/**
 * What top players hold on a hero, the most common first (ADR-026). Of a hero played in several ways it is the way
 * whose items the build holds most of, so a build with a jungle item is not offered what a support takes.
 */
export function usualItems(usual: readonly UsualBuild[], held: readonly string[]): UsualItem[] {
  const ways = usual.map((way) => {
    const players = new Map<string, number>()
    for (const piece of way.items)
      for (const choice of [piece, ...piece.instead])
        players.set(choice.id, (players.get(choice.id) ?? 0) + choice.players)
    const alike = held.reduce((sum, id) => sum + (players.get(id) ?? 0) / way.players, 0)
    return { way, players, alike }
  })
  const [closest] = ways.sort((a, b) => b.alike - a.alike)
  if (!closest) return []
  return [...closest.players]
    .map(([id, players]) => ({ id, share: Math.min(100, Math.round((players / closest.way.players) * 100)) }))
    .sort((a, b) => b.share - a.share)
}
