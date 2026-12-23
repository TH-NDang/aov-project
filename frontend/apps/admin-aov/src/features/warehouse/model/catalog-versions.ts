import type { WarehouseContents, WarehouseKind } from "@aov/ui/lib/warehouse-content"
import type { PatchOrder } from "@/lib/patch-order"
import type { WarehouseEntry } from "./warehouse-types"

type Entry<K extends WarehouseKind> = WarehouseEntry<WarehouseContents[K]>

/** One entry as players have it now and as a later patch leaves it; the same entry until such a patch touches it. */
export interface VersionedEntry<K extends WarehouseKind = WarehouseKind> {
  /** None for an entry that only a later patch brings. */
  live?: Entry<K>
  /** None while no later patch holds data of its own about the entry. */
  coming?: Entry<K>
}

export const isAhead = ({ revision }: Pick<WarehouseEntry, "revision">, order: PatchOrder) =>
  order.isLater(revision.effectiveFromPatchVariantId)

/**
 * The server lists each entry at its newest version, and a patch still on the test server is newer than the one in
 * play. The entries such a patch touched are therefore looked up again in the catalog in force and among the drafts.
 */
export function splitVersions<K extends WarehouseKind>(
  newest: readonly Entry<K>[],
  { inForce, drafts, order }: { inForce: readonly Entry<K>[]; drafts: readonly Entry<K>[]; order: PatchOrder },
): VersionedEntry<K>[] {
  const played = new Map(inForce.map((entry) => [entry.id, entry]))
  // An entry has one draft at most, so a draft of the version in play stands in for it.
  for (const draft of drafts) if (!isAhead(draft, order)) played.set(draft.id, draft)
  return newest.map((entry) =>
    isAhead(entry, order) ? { live: played.get(entry.id), coming: entry } : { live: entry },
  )
}
