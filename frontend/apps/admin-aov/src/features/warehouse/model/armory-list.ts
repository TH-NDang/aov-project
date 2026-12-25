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
import { changeKindLabel, changeKindRank } from "@aov/ui/lib/change-kinds"
import type { PatchOrder } from "@/lib/patch-order"
import { matchesQuery } from "@/lib/text"
import type { CatalogChange, CatalogChangeKind } from "../components/history/catalog-changes"
import { isAhead, type VersionedEntry } from "./catalog-versions"
import type { WarehouseEntry, WarehouseMetadata } from "./warehouse-types"

/** Everything, what the patch in play changed, what a later patch will change, or what is not published yet. */
export const ARMORY_SCOPES = ["all", "patch", "coming", "editing"] as const
export type ArmoryScope = (typeof ARMORY_SCOPES)[number]

export type ArmoryEntry<K extends WarehouseKind = WarehouseKind> = WarehouseEntry<WarehouseContents[K]>

export interface ArmoryRow<K extends WarehouseKind = WarehouseKind> {
  /** The version being worked on, its draft when there is one, with the edits made here already in it. */
  entry: ArmoryEntry<K>
  name: string
  /** The entry is as a later patch leaves it, not as players have it now. */
  ahead: boolean
  /** The other of those two versions; none for an entry with one version, or one only a later patch brings. */
  other?: ArmoryEntry<K>
  /** What later patches do to it. */
  coming?: { kinds: CatalogChangeKind[]; summary: string | null; locale: string | null }
  /** Edited here and not sent yet. */
  unsaved: boolean
  /** What is being edited is the other version. An entry has one draft at a time, so this one can only be read. */
  locked: boolean
  /** Taken out of the game by a patch. */
  removed: boolean
  /** What the patch in play did to it. */
  changed: CatalogChangeKind[]
}

/** A catalog as players have it now, and as the patches after the one in play leave it. */
export interface ArmoryRows<K extends WarehouseKind = WarehouseKind> {
  live: ArmoryRow<K>[]
  coming: ArmoryRow<K>[]
}

export interface ArmoryGroup<K extends WarehouseKind = WarehouseKind> {
  key: string
  label: string
  /** The shop group or the enchantment branch itself, which has a name and pictures of its own to edit. */
  metadata?: WarehouseMetadata
  rows: ArmoryRow<K>[]
}

/** The entry is new: no patch players have holds it. */
export const isOnlyComing = (row: ArmoryRow) => row.ahead && !row.other

/** What each entry went through last, by the order of the patches. */
function lastChanges(changes: readonly CatalogChange[], { at }: PatchOrder) {
  const last = new Map<string, CatalogChange>()
  for (const change of changes) {
    const before = last.get(change.ownerId)
    if (!before || at(change.patchVariantId) >= at(before.patchVariantId)) last.set(change.ownerId, change)
  }
  return last
}

/** The changes under each entry, without the records of its data being imported. */
function gameChanges(changes: readonly CatalogChange[]) {
  const own = new Map<string, { kinds: CatalogChangeKind[]; summary: string | null; locale: string | null }>()
  for (const { ownerId, kinds, summary, actualLocale } of changes) {
    const real = kinds.filter((kind) => kind !== "DATA_BASELINE")
    if (!real.length) continue
    const before = own.get(ownerId)
    own.set(ownerId, {
      kinds: [...new Set([...(before?.kinds ?? []), ...real])],
      summary: summary ?? before?.summary ?? null,
      locale: summary ? actualLocale : (before?.locale ?? null),
    })
  }
  return own
}

export function armoryRows<K extends WarehouseKind>({
  kind,
  entries,
  changes,
  order,
  edits,
  locale,
}: {
  kind: K
  entries: readonly VersionedEntry<K>[]
  changes: readonly CatalogChange[]
  order: PatchOrder
  edits: ReadonlyMap<string, { entry: ArmoryEntry<K>; content: WarehouseContents[K] }>
  locale: string
}): ArmoryRows<K> {
  const past = changes.filter((change) => !order.isLater(change.patchVariantId))
  const now = gameChanges(past.filter((change) => change.patchVariantId === order.current))
  const later = gameChanges(changes.filter((change) => order.isLater(change.patchVariantId)))
  const lastNow = lastChanges(past, order)
  const lastEver = lastChanges(changes, order)

  const rowOf = ({ live, coming }: VersionedEntry<K>, ahead: boolean): ArmoryRow<K> => {
    const stored = ((ahead ? coming : live) ?? live ?? coming)!
    const other = live && coming && (ahead ? live : coming)
    const edit = edits.get(stored.id)
    const own = edit && (!other || isAhead(edit.entry, order) === ahead) ? edit : undefined
    const entry = own ? { ...own.entry, content: own.content } : stored
    const last = (ahead ? lastEver : lastNow).get(entry.id)
    return {
      entry,
      name: warehouseName(entry, locale),
      ahead: ahead && !!coming,
      other,
      coming: later.get(entry.id) ?? (coming && { kinds: [], summary: null, locale: null }),
      unsaved: !!own,
      locked: !own && (!!edit || other?.revision.state === "DRAFT"),
      removed:
        kind === "spells"
          ? (entry.content as SpellContent).availability === "REMOVED"
          : !!last?.kinds.includes("REMOVED"),
      changed: now.get(entry.id)?.kinds ?? [],
    }
  }
  return {
    live: entries.filter((entry) => entry.live).map((entry) => rowOf(entry, false)),
    coming: entries.map((entry) => rowOf(entry, true)),
  }
}

const isEditing = (row: ArmoryRow) => row.unsaved || row.entry.revision.state === "DRAFT"

/**
 * The rows a part of the list holds. What is edited is listed in the version it is edited in, and an entry that only a
 * later patch brings can be found among all of them.
 */
export function rowsIn<K extends WarehouseKind>({ live, coming }: ArmoryRows<K>, scope: ArmoryScope): ArmoryRow<K>[] {
  if (scope === "coming") return coming.filter((row) => row.coming)
  if (scope === "patch") return live.filter((row) => row.changed.length > 0)
  if (scope === "editing") return [...live, ...coming.filter((row) => row.ahead)].filter(isEditing)
  return [...live, ...coming.filter(isOnlyComing)]
}

export function filterArmory<K extends WarehouseKind>(
  rows: readonly ArmoryRow<K>[],
  query: string,
  accept: (row: ArmoryRow<K>) => boolean = () => true,
) {
  return rows.filter((row) => accept(row) && matchesQuery(query, row.name, row.entry.code))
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

/** The kind a changed entry is filed under: the first of its kinds in the order readers look for. */
function mainKind({ coming }: ArmoryRow) {
  const [kind] = [...(coming?.kinds ?? [])].sort((a, b) => changeKindRank(a) - changeKindRank(b))
  return kind ?? "UPDATED"
}

/**
 * The entries as the shop files them; those only a later patch brings and those taken out of the game come last. What
 * a later patch changes is filed by what it does instead, in the order of the shop within each kind.
 */
export function groupArmory<K extends WarehouseKind>(
  kind: K,
  rows: readonly ArmoryRow<K>[],
  {
    scope = "all",
    metadata,
    locale,
    comingNoun = "bản tới",
  }: { scope?: ArmoryScope; metadata: readonly WarehouseMetadata[]; locale: string; comingNoun?: string },
): ArmoryGroup<K>[] {
  const file = (row: ArmoryRow<K>) => {
    const shop = place(kind, row.entry, metadata, locale)
    if (scope === "coming") {
      const change = mainKind(row)
      return {
        key: change,
        label: changeKindLabel(change, "vi-VN"),
        metadata: undefined,
        order: changeKindRank(change),
        rank: [shop.order, ...shop.rank],
      }
    }
    if (row.removed) return { key: "removed", label: "Đã gỡ khỏi game", metadata: undefined, order: LAST + 2, rank: [] }
    if (scope === "all" && isOnlyComing(row))
      return { ...shop, key: "coming", label: `Chỉ có ở ${comingNoun}`, metadata: undefined, order: LAST + 1 }
    return shop
  }
  const placed = rows.map((row) => ({ row, at: file(row) }))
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
