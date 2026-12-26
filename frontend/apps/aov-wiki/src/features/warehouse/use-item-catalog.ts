import { useCallback, useMemo } from "react"
import { useSearchParams } from "react-router"
import { arcanaCombatGroup } from "@aov/ui/lib/arcana-combat-group"
import { arcanaSymbol, arcanaSymbolOrder } from "@aov/ui/lib/arcana-symbols"
import {
  ITEM_STAT_FILTERS,
  itemFilterStats,
  itemMatchesStatFilters,
  itemStatDefinitionByCode,
  itemReaderContent,
  itemStatFilterCounts,
} from "@aov/ui/lib/item-description"
import { itemMatchesCategory } from "@aov/ui/lib/item-layout"
import {
  warehouseName,
  warehouseText,
  type PublishedWarehouseRecord,
  type WarehouseGroup,
  type WarehouseKind,
} from "../../lib/warehouse-types"
import { givenStats, itemShelves, mostFirst, partsOf } from "./items/item-shelves-model"

export type WarehouseItem = Extract<PublishedWarehouseRecord, { kind: "items" }>
export type WarehouseArcana = Extract<PublishedWarehouseRecord, { kind: "arcana" }>
export type WarehouseEnchantment = Extract<PublishedWarehouseRecord, { kind: "enchantments" }>
export type WarehouseSpell = Extract<PublishedWarehouseRecord, { kind: "spells" }>

/** The view of the item catalog: the shop group shown, the stats filtered on, and its items on their shelves. */
export function useItemCatalog({
  items,
  removed,
  groups,
  group,
  selected,
  locale,
}: {
  items: WarehouseItem[]
  /** Items the game no longer has; each stays with the group it was sold in. */
  removed: WarehouseItem[]
  groups: WarehouseGroup[]
  group: string
  selected: WarehouseItem | undefined
  locale: string
}) {
  const [params, setParams] = useSearchParams()
  const statsParam = params.get("stats") ?? ""
  const stats = useMemo(() => statsParam.split(",").filter(Boolean), [statsParam])
  // One group is always shown: the one asked for, else the open item's, else the shop's first.
  const category = group || selected?.content.categoryCode || groups[0]?.code || ""

  const readingById = useMemo(
    () =>
      new Map(
        [...items, ...removed].map((item) => [
          item.id,
          itemReaderContent(item.content, warehouseText(item.content.translations, locale), locale),
        ]),
      ),
    [items, removed, locale],
  )
  // The filters also count the stats an effect grants, such as the magic pierce of a passive.
  const filterStatsOf = useCallback(
    (item: WarehouseItem) => {
      const reading = readingById.get(item.id)
      return reading ? itemFilterStats(reading) : []
    },
    [readingById],
  )

  const matches = useCallback(
    (item: WarehouseItem) => itemMatchesStatFilters(filterStatsOf(item), stats),
    [filterStatsOf, stats],
  )
  const visible = useMemo(() => items.filter(matches), [items, matches])
  const inCategory = useCallback((item: WarehouseItem) => !category || itemMatchesCategory(item, category), [category])
  const counts = useMemo(
    () => itemStatFilterCounts(items.filter(inCategory).map(filterStatsOf), stats),
    [items, inCategory, filterStatsOf, stats],
  )
  const listed = useMemo(() => visible.filter(inCategory), [visible, inCategory])
  const givenById = useMemo(
    () => new Map([...readingById].map(([id, reading]) => [id, givenStats(reading)])),
    [readingById],
  )
  // Every stat the group gives, whatever is filtered on, so the filters stay as they are while the reader compares.
  const offered = useMemo(
    () =>
      new Set(
        items.filter(inCategory).flatMap((item) => (givenById.get(item.id) ?? []).map(({ filter }) => filter.key)),
      ),
    [items, inCategory, givenById],
  )
  const given = useCallback((item: WarehouseItem) => givenById.get(item.id) ?? [], [givenById])
  const parts = useMemo(() => partsOf(items), [items])
  const shelves = useMemo(() => itemShelves(listed, { parts, stats, given }), [listed, parts, stats, given])
  const gone = useMemo(() => {
    const kept = removed.filter((item) => inCategory(item) && matches(item))
    return kept.sort(mostFirst(kept, stats[0], given))
  }, [removed, inCategory, matches, stats, given])
  const order = useMemo(() => shelves.flatMap((shelf) => shelf.items), [shelves])

  function setStats(value: string[]) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value.length) next.set("stats", value.join(","))
        else next.delete("stats")
        return next
      },
      { replace: true },
    )
  }

  return { stats, setStats, counts, category, visible, offered, given, shelves, gone, order }
}

export type ItemCatalogView = ReturnType<typeof useItemCatalog>

export const ARCANA_COLORS = ["RED", "PURPLE", "GREEN"] as const
export type ArcanaColor = (typeof ARCANA_COLORS)[number]
export const ARCANA_FAMILIES = ["physical", "magic", "neutral"] as const
export type ArcanaFamily = (typeof ARCANA_FAMILIES)[number]

/**
 * The arcana filters as the address carries them; an old link may still name the color as `group`. The stats are the
 * stat filters of the item catalog (`stats=`), so both catalogs filter the same way.
 */
export function arcanaFilters(params: URLSearchParams, group: string) {
  return {
    color: params.get("color") || group,
    tier: params.get("tier") ?? "",
    stats: (params.get("stats") ?? "").split(",").filter(Boolean),
  }
}

export type ArcanaFilters = ReturnType<typeof arcanaFilters>

/** An arcana's stats as the stat filters name them. */
export function arcanaFilterStats(entry: WarehouseArcana) {
  return entry.content.stats.flatMap((stat) => {
    const key = itemStatDefinitionByCode(stat.key)?.key
    return key ? [{ key }] : []
  })
}

/** The stat codes the chosen stat filters cover, such as both kinds of life steal for "lifesteal". */
export function arcanaChosenCodes(filters: readonly string[]) {
  return new Set(
    ITEM_STAT_FILTERS.filter((filter) => filters.includes(filter.key))
      .flatMap((filter) => filter.stats)
      .flatMap((key) => itemStatDefinitionByCode(key)?.code ?? []),
  )
}

/** Arcana left by the color and tier filters: the stats on offer are read from these. */
export function arcanaCandidates(entries: PublishedWarehouseRecord[], filters: { color: string; tier: string }) {
  return entries
    .filter((entry): entry is WarehouseArcana => entry.kind === "arcana")
    .filter(
      (entry) =>
        (!filters.color || entry.content.color === filters.color) &&
        (!filters.tier || entry.content.tier === Number(filters.tier)),
    )
}

/** How many arcana each stat filter would leave, beside the stat filters already chosen. */
export function arcanaStatCounts(entries: PublishedWarehouseRecord[], filters: ArcanaFilters) {
  return itemStatFilterCounts(arcanaCandidates(entries, filters).map(arcanaFilterStats), filters.stats)
}

/**
 * The arcana on screen in reading order: highest tier first, then color, then the symbol of the picture in the game's
 * order, then the most of a compared stat, then what the stats serve, then name.
 */
export function arcanaRows(entries: PublishedWarehouseRecord[], filters: ArcanaFilters, locale: string) {
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  // With a stat chosen, the reader is comparing it: the most of the first one chosen comes first.
  const compared = arcanaChosenCodes(filters.stats.slice(0, 1))
  const amount = (entry: WarehouseArcana) =>
    entry.content.stats.reduce((total, stat) => total + (compared.has(stat.key) ? stat.value : 0), 0)
  return arcanaCandidates(entries, filters)
    .filter((entry) => itemMatchesStatFilters(arcanaFilterStats(entry), filters.stats))
    .map((entry) => ({ entry, family: arcanaCombatGroup(entry.content), symbol: arcanaSymbol(entry.content) }))
    .sort(
      (a, b) =>
        b.entry.content.tier - a.entry.content.tier ||
        ARCANA_COLORS.indexOf(a.entry.content.color) - ARCANA_COLORS.indexOf(b.entry.content.color) ||
        arcanaSymbolOrder(a.entry.content.color, a.symbol) - arcanaSymbolOrder(b.entry.content.color, b.symbol) ||
        amount(b.entry) - amount(a.entry) ||
        ARCANA_FAMILIES.indexOf(a.family) - ARCANA_FAMILIES.indexOf(b.family) ||
        compare(warehouseName(a.entry, locale), warehouseName(b.entry, locale)),
    )
}

/** Enchantments in reading order: branch, then tier, then the place within the tier. */
export function enchantmentRows(
  entries: PublishedWarehouseRecord[],
  group: string,
  groups: WarehouseGroup[],
  locale: string,
) {
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  const known = groups.map((branch) => branch.code)
  // A branch the catalog does not describe yet still shows its enchantments, after the known ones.
  const branch = (code: string) => (known.includes(code) ? known.indexOf(code) : known.length)
  return entries
    .filter((entry): entry is WarehouseEnchantment => entry.kind === "enchantments")
    .filter((entry) => !group || entry.content.branchCode === group)
    .sort(
      (a, b) =>
        branch(a.content.branchCode) - branch(b.content.branchCode) ||
        a.content.branchCode.localeCompare(b.content.branchCode) ||
        a.content.tier - b.content.tier ||
        (a.content.position ?? 999) - (b.content.position ?? 999) ||
        compare(warehouseName(a, locale), warehouseName(b, locale)),
    )
}

export const isRetiredSpell = (entry: WarehouseSpell) =>
  !!entry.content.legacy || entry.content.availability === "REMOVED" || !!entry.removedIn

/** Talents in the game's own order, the ones still in the game first. */
export function spellRows(entries: PublishedWarehouseRecord[], locale: string) {
  const { compare } = new Intl.Collator(locale, { numeric: true, sensitivity: "base" })
  return entries
    .filter((entry): entry is WarehouseSpell => entry.kind === "spells")
    .sort(
      (a, b) =>
        Number(isRetiredSpell(a)) - Number(isRetiredSpell(b)) ||
        a.content.displayOrder - b.content.displayOrder ||
        compare(warehouseName(a, locale), warehouseName(b, locale)),
    )
}

/** Entries other than items, in the order their catalog lays them out. */
export function warehouseReadingOrder(
  kind: WarehouseKind,
  entries: PublishedWarehouseRecord[],
  group: string,
  groups: WarehouseGroup[],
  params: URLSearchParams,
  locale: string,
): PublishedWarehouseRecord[] {
  if (kind === "arcana") return arcanaRows(entries, arcanaFilters(params, group), locale).map(({ entry }) => entry)
  if (kind === "enchantments") return enchantmentRows(entries, group, groups, locale)
  if (kind === "spells") return spellRows(entries, locale)
  return entries
}
