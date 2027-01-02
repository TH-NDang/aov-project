import { onePerBuild } from "@aov/ui/lib/build-items"
import type { ItemEffectGameplay } from "@aov/ui/lib/item-description"

/** What is read of an item to find the passives it shares. */
export interface PassiveItem {
  content: {
    tier?: number | null
    categoryCode?: string | null
    effects?: readonly ItemEffectGameplay[] | null
  }
}

/** The tier of a finished item; the ones it is made of are sold on or built into it. */
const FINISHED = 3

/**
 * The unique passives that two finished items or more carry, each with its items: bought together, only the strongest
 * of them works. Items a hero holds one of anyway, such as jungle items, are left out while nothing else shares theirs.
 */
export function sharedPassives<T extends PassiveItem>(items: readonly T[]): { key: string; items: T[] }[] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    if (item.content.tier !== FINISHED) continue
    const keys = (item.content.effects ?? []).filter((effect) => effect.unique).map((effect) => effect.key)
    for (const key of new Set(keys)) groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups].flatMap(([key, sharers]) => {
    const group = sharers[0]!.content.categoryCode
    const never = onePerBuild(group) && sharers.every((item) => item.content.categoryCode === group)
    return sharers.length > 1 && !never ? [{ key, items: sharers }] : []
  })
}
