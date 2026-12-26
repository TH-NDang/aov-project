/** What a shelf of an update's armory notes needs to know of an entry: the kind of its change and its group. */
export interface ShelvedEntry {
  kind?: string | null
  /** The entry's group, such as the shop group "cong" or an enchantment's branch; null for an entry of none. */
  category?: string | null
  tier?: number | null
}

export interface ArmoryShelves<T> {
  /** Entries the update brings into the game. */
  added: T[]
  /** The changed entries by group, in the game's order, highest tier first; entries of no known group come last. */
  groups: { category: string | null; entries: T[] }[]
  /** Entries the update takes out of the game. */
  removed: T[]
}

const isAdded = (kind: string | null | undefined) => kind === "ADDED" || kind === "RELEASE"

/** Entries by group, in the game's order (`order`, by code); those of no known group come last. */
export function armoryGroups<T extends Pick<ShelvedEntry, "category">>(
  entries: readonly T[],
  order: readonly string[],
) {
  const groups = new Map<string | null, T[]>()
  for (const entry of entries) {
    const category = entry.category && order.includes(entry.category) ? entry.category : null
    groups.set(category, [...(groups.get(category) ?? []), entry])
  }
  const rank = (category: string | null) => (category === null ? order.length : order.indexOf(category))
  return [...groups]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([category, grouped]) => ({ category, entries: grouped }))
}

/**
 * An update's armory notes laid out the way readers look for them: what came into the game first, then what changed,
 * by group, then what left the game. `order` lists the groups by their codes.
 */
export function armoryShelves<T extends ShelvedEntry>(
  entries: readonly T[],
  order: readonly string[],
): ArmoryShelves<T> {
  // A shelf is read by tier. The patch lists its entries by kind of change first, an order that stays within a tier.
  const byTier = (held: readonly T[]) => [...held].sort((a, b) => (b.tier ?? 0) - (a.tier ?? 0))
  return {
    added: entries.filter((entry) => isAdded(entry.kind)),
    groups: armoryGroups(byTier(entries.filter((entry) => !isAdded(entry.kind) && entry.kind !== "REMOVED")), order),
    removed: entries.filter((entry) => entry.kind === "REMOVED"),
  }
}

/** Which of an update's armory notes a filter keeps: all of them, the new ones, one group or the removed ones. */
export type ArmoryFilter = null | "added" | "removed" | { category: string | null }

export function keepsArmoryEntry(filter: ArmoryFilter, entry: ShelvedEntry, order: readonly string[]) {
  if (filter === null) return true
  if (filter === "added") return isAdded(entry.kind)
  if (filter === "removed") return entry.kind === "REMOVED"
  if (isAdded(entry.kind) || entry.kind === "REMOVED") return false
  const category = entry.category && order.includes(entry.category) ? entry.category : null
  return category === filter.category
}
