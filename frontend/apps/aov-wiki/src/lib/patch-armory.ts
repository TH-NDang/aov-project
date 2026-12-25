/** What a shelf of an update's armory notes needs to know of an entry: the kind of its change and its shop group. */
export interface ShelvedEntry {
  kind?: string | null
  /** The entry's shop group, such as "cong"; null for an entry the shop does not group. */
  category?: string | null
}

export interface ArmoryShelves<T> {
  /** Entries the update brings into the shop. */
  added: T[]
  /** Entries the update takes out of the shop. */
  removed: T[]
  /** The changed entries by shop group, in the shop's order; entries of no known group come last. */
  groups: { category: string | null; entries: T[] }[]
}

const isAdded = (kind: string | null | undefined) => kind === "ADDED" || kind === "RELEASE"

/** Entries by shop group, in the shop's order (`order`, by code); those of no known group come last. */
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
 * An update's armory notes laid out the way readers look for them: what came into the shop first, then what left it,
 * then what changed, grouped as the shop groups it. `order` lists the shop's groups by their codes.
 */
export function armoryShelves<T extends ShelvedEntry>(
  entries: readonly T[],
  order: readonly string[],
): ArmoryShelves<T> {
  return {
    added: entries.filter((entry) => isAdded(entry.kind)),
    removed: entries.filter((entry) => entry.kind === "REMOVED"),
    groups: armoryGroups(
      entries.filter((entry) => !isAdded(entry.kind) && entry.kind !== "REMOVED"),
      order,
    ),
  }
}

/** Which of an update's armory notes a filter keeps: all of them, the new ones, the removed ones or one shop group. */
export type ArmoryFilter = null | "added" | "removed" | { category: string | null }

export function keepsArmoryEntry(filter: ArmoryFilter, entry: ShelvedEntry, order: readonly string[]) {
  if (filter === null) return true
  if (filter === "added") return isAdded(entry.kind)
  if (filter === "removed") return entry.kind === "REMOVED"
  if (isAdded(entry.kind) || entry.kind === "REMOVED") return false
  const category = entry.category && order.includes(entry.category) ? entry.category : null
  return category === filter.category
}
