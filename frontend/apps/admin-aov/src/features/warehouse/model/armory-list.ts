import { arcanaGroupLabel } from "@aov/ui/lib/arcana-names"
import {
  warehouseName,
  warehouseText,
  type ArcanaContent,
  type EnchantmentContent,
  type ItemContent,
  type SpellContent,
  type WarehouseContents,
  type WarehouseKind,
} from "@aov/ui/lib/warehouse-content"
import { matchesQuery } from "@/lib/text"
import type { CatalogChange, CatalogChangeKind } from "../components/history/catalog-changes"
import type { WarehouseEntry, WarehouseMetadata } from "./warehouse-types"

export type ArmoryScope = "all" | "patch" | "editing"

export type ArmoryEntry<K extends WarehouseKind = WarehouseKind> = WarehouseEntry<WarehouseContents[K]>

export interface ArmoryRow<K extends WarehouseKind = WarehouseKind> {
  /** The version being worked on, its draft when there is one, with the edits made here already in it. */
  entry: ArmoryEntry<K>
  name: string
  /** Edited here and not sent yet. */
  unsaved: boolean
  /** Taken out of the game by a patch. */
  removed: boolean
  /** What the patch in play did to it. */
  changed: CatalogChangeKind[]
}

export interface ArmoryGroup<K extends WarehouseKind = WarehouseKind> {
  key: string
  label: string
  /** The shop group or the enchantment branch itself, which has a name and pictures of its own to edit. */
  metadata?: WarehouseMetadata
  rows: ArmoryRow<K>[]
}

type Ordinals = ReadonlyMap<string, number>

/** What each entry went through last, by the order of the patches. */
function lastChanges(changes: readonly CatalogChange[], ordinals: Ordinals) {
  const last = new Map<string, CatalogChange>()
  const at = (change?: CatalogChange) => (change ? (ordinals.get(change.patchVariantId) ?? 0) : -1)
  for (const change of changes) if (at(change) >= at(last.get(change.ownerId))) last.set(change.ownerId, change)
  return last
}

export function armoryRows<K extends WarehouseKind>({
  kind,
  entries,
  changes,
  patchId,
  ordinals,
  edits,
  locale,
}: {
  kind: K
  entries: readonly ArmoryEntry<K>[]
  changes: readonly CatalogChange[]
  /** The patch in play. */
  patchId: string
  ordinals: Ordinals
  edits: ReadonlyMap<string, { entry: ArmoryEntry<K>; content: WarehouseContents[K] }>
  locale: string
}): ArmoryRow<K>[] {
  const last = lastChanges(changes, ordinals)
  const now = new Map<string, CatalogChangeKind[]>()
  for (const change of changes)
    if (change.patchVariantId === patchId)
      now.set(change.ownerId, [
        ...(now.get(change.ownerId) ?? []),
        ...change.kinds.filter((name) => name !== "DATA_BASELINE"),
      ])
  return entries.map((stored) => {
    const edit = edits.get(stored.id)
    const entry = edit ? { ...edit.entry, content: edit.content } : stored
    const spell = kind === "spells" ? (entry.content as SpellContent) : undefined
    return {
      entry,
      name: warehouseName(entry, locale),
      unsaved: !!edit,
      removed: spell ? spell.availability === "REMOVED" : !!last.get(entry.id)?.kinds.includes("REMOVED"),
      changed: now.get(entry.id) ?? [],
    }
  })
}

export const inScope = (row: ArmoryRow, scope: ArmoryScope) =>
  scope === "all" || (scope === "patch" ? row.changed.length > 0 : row.unsaved || row.entry.revision.state === "DRAFT")

export function filterArmory<K extends WarehouseKind>(
  rows: readonly ArmoryRow<K>[],
  scope: ArmoryScope,
  query: string,
  accept: (row: ArmoryRow<K>) => boolean = () => true,
) {
  return rows.filter((row) => inScope(row, scope) && accept(row) && matchesQuery(query, row.name, row.entry.code))
}

const COLORS: ArcanaContent["color"][] = ["RED", "PURPLE", "GREEN"]
const LAST = 999

/** Where an entry stands: the group it belongs to, the order of that group, and its own order inside it. */
function place(kind: WarehouseKind, { content }: ArmoryEntry, metadata: readonly WarehouseMetadata[], locale: string) {
  const own = (code: string | null, unknown: string) => {
    const group = metadata.find((entry) => entry.code === code)
    return {
      key: group?.code ?? "",
      label: group ? (warehouseText(group.translations, locale)?.name ?? group.code) : unknown,
      metadata: group,
      order: group?.displayOrder ?? LAST,
    }
  }
  if (kind === "items") {
    const { categoryCode, tier, price } = content as ItemContent
    return { ...own(categoryCode, "Chưa xếp nhóm"), rank: [-(tier ?? 0), -(price ?? 0)] }
  }
  if (kind === "enchantments") {
    const { branchCode, tier, position } = content as EnchantmentContent
    return { ...own(branchCode, "Chưa xếp hệ"), rank: [tier, position ?? LAST] }
  }
  if (kind === "arcana") {
    const { color, tier } = content as ArcanaContent
    return {
      key: `${color}-${tier}`,
      label: arcanaGroupLabel(color, tier, locale),
      metadata: undefined,
      order: (3 - tier) * COLORS.length + COLORS.indexOf(color),
      rank: [],
    }
  }
  return { key: "", label: "", metadata: undefined, order: 0, rank: [(content as SpellContent).displayOrder] }
}

/** The entries as the shop files them; what a patch took out of the game comes last. */
export function groupArmory<K extends WarehouseKind>(
  kind: K,
  rows: readonly ArmoryRow<K>[],
  metadata: readonly WarehouseMetadata[],
  locale: string,
): ArmoryGroup<K>[] {
  const placed = rows.map((row) => ({
    row,
    at: row.removed
      ? { key: "removed", label: "Đã gỡ khỏi game", metadata: undefined, order: LAST + 1, rank: [] as number[] }
      : place(kind, row.entry, metadata, locale),
  }))
  placed.sort((a, b) => {
    if (a.at.order !== b.at.order) return a.at.order - b.at.order
    for (const [index, rank] of a.at.rank.entries())
      if (rank !== b.at.rank[index]) return rank - (b.at.rank[index] ?? LAST)
    return a.row.name.localeCompare(b.row.name, locale)
  })
  const groups = new Map<string, ArmoryGroup<K>>()
  for (const { row, at } of placed) {
    const group = groups.get(at.key)
    if (group) group.rows.push(row)
    else groups.set(at.key, { key: at.key, label: at.label, metadata: at.metadata, rows: [row] })
  }
  return [...groups.values()]
}
