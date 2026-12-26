/** What the armory notes of an update need to know of an entry to place it: the kind of its change and its group. */
export interface PlacedEntry {
  kind?: string | null
  /** The entry's group, such as the shop group "cong" or an enchantment's branch; null for an entry of none. */
  category?: string | null
}

const isAdded = (kind: string | null | undefined) => kind === "ADDED" || kind === "RELEASE"

/** The kind of change an entry is read under: all that is new together, and what has no kind as an update. */
export const armoryKind = ({ kind }: Pick<PlacedEntry, "kind">) => (isAdded(kind) ? "ADDED" : (kind ?? "UPDATED"))

/** Entries by kind of change, each kind once, in the order the update lists them. */
export function armoryKinds<T extends Pick<PlacedEntry, "kind">>(entries: readonly T[]) {
  const kinds = new Map<string, T[]>()
  for (const entry of entries) kinds.set(armoryKind(entry), [...(kinds.get(armoryKind(entry)) ?? []), entry])
  return [...kinds].map(([kind, held]) => ({ kind, entries: held }))
}

const groupOf = ({ category }: Pick<PlacedEntry, "category">, order: readonly string[]) =>
  category && order.includes(category) ? category : null

/** Entries by group, in the game's order (`order`, by code); those of no known group come last. */
export function armoryGroups<T extends Pick<PlacedEntry, "category">>(entries: readonly T[], order: readonly string[]) {
  const groups = new Map<string | null, T[]>()
  for (const entry of entries) {
    const category = groupOf(entry, order)
    groups.set(category, [...(groups.get(category) ?? []), entry])
  }
  const rank = (category: string | null) => (category === null ? order.length : order.indexOf(category))
  return [...groups]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([category, grouped]) => ({ category, entries: grouped }))
}

/** The tiers entries are told apart by, highest first; none when they are all of one, as naming it would say nothing. */
export function armoryTiers(entries: readonly { tier?: number | null }[]) {
  const tiers = [...new Set(entries.map((entry) => entry.tier ?? 0))].sort((a, b) => b - a)
  return tiers.length > 1 ? tiers : []
}

/**
 * The tiers a group holds, each with its row in a table of all `tiers`, whose first row is the group's name, and the row
 * of what comes `next` in the group, its foot after the last. `late` marks a group that starts below the highest tier.
 */
export function tierRows<T extends { tier?: number | null }>(entries: readonly T[], tiers: readonly number[]) {
  const held = tiers
    .map((tier, index) => ({ tier, row: index + 2, entries: entries.filter((entry) => (entry.tier ?? 0) === tier) }))
    .filter((level) => level.entries.length > 0)
  return held.map((level, index) => ({
    ...level,
    next: held[index + 1]?.row ?? tiers.length + 2,
    late: index === 0 && level.row > 2,
  }))
}

/**
 * The kinds of change in rows, in their order: one that needs the whole width alone, the others two by two. What was
 * strengthened and what was weakened always share a row, so the two read against each other.
 */
export function zoneRows<T extends { kind: string }>(zones: readonly T[], needsWidth: (zone: T) => boolean): T[][] {
  const rows: T[][] = []
  let open = false
  zones.forEach((zone, index) => {
    const alone = needsWidth(zone)
    const next = zones[index + 1]
    const paired = zone.kind === "BUFF" && next?.kind === "NERF" && !needsWidth(next)
    if (open && !alone && !paired) {
      rows[rows.length - 1].push(zone)
      open = false
      return
    }
    rows.push([zone])
    open = !alone
  })
  return rows
}

/** Which of an update's armory notes a filter keeps: all of them, those of one kind of change or those of one group. */
export type ArmoryFilter = null | { kind: string } | { category: string | null }

export function keepsArmoryEntry(filter: ArmoryFilter, entry: PlacedEntry, order: readonly string[]) {
  if (filter === null) return true
  return "kind" in filter ? armoryKind(entry) === filter.kind : groupOf(entry, order) === filter.category
}
