import type { BuildStep, ItemCategory, Lane, Reference } from "@aov/community-contracts"
import { ONE_PER_BUILD_GROUPS } from "@aov/ui/lib/build-items"
import { MIN_TIER, type ItemGroup, type ItemIndex } from "./build"

/** A group of the game's shop a picker browses by, as a tab; the items no group holds have one of their own. */
export type ShopTab = { code: string; name: string; iconUrl?: string | null }

/** The tab of the items the shop of the wiki puts in no group. */
export const OTHER_TAB = ":other"

/**
 * Groups whose items come along with any build, so they say nothing of the kind of build a player goes for: the groups
 * a build holds one item of (boots, the jungle item, the support item).
 */
const ALONGSIDE = new Set<string>(ONE_PER_BUILD_GROUPS)

/** The group a lane starts on, while a player has nothing recorded yet. */
const LANE_START: Partial<Record<Lane, string>> = { JUNGLE: "di-rung", SUPPORT: "phu-tro", MID: "phep" }
const FIRST_START = "cong"

/** An item a build may name: of tier 2 or 3, or of a tier nobody knows. */
const buildable = (item: Reference) => (item.tier ?? MIN_TIER) >= MIN_TIER

const groupOf = (item: Reference, known: Set<string>) =>
  item.shop?.category && known.has(item.shop.category) ? item.shop.category : OTHER_TAB

/**
 * The tabs of the shop: each group of the catalog that holds an item a build may name, in the catalog's order, then the
 * items that are in none. A catalog that knows no group, or none of its items, has no tabs.
 */
export function shopTabs(index: ItemIndex, categories: readonly ItemCategory[] | undefined): ShopTab[] {
  if (!categories?.length) return []
  const known = new Set(categories.map((category) => category.code))
  const held = new Set(index.items.filter(buildable).map((item) => groupOf(item, known)))
  const tabs: ShopTab[] = categories.filter((category) => held.has(category.code))
  if (!tabs.length) return []
  return held.has(OTHER_TAB) ? [...tabs, { code: OTHER_TAB, name: "Khác" }] : tabs
}

/** The place of an item in its group: by set, row and column, an item without a cell after those with one. */
const cell = (item: Reference) =>
  [
    item.shop?.variant ?? "",
    item.shop?.row ?? Number.MAX_SAFE_INTEGER,
    item.shop?.column ?? Number.MAX_SAFE_INTEGER,
  ] as const

function shopOrder(a: Reference, b: Reference) {
  const [setA, rowA, columnA] = cell(a)
  const [setB, rowB, columnB] = cell(b)
  return setA.localeCompare(setB) || rowA - rowB || columnA - columnB || a.name.localeCompare(b.name, "vi")
}

/** The items of one tab, the finished ones first, each tier in the order of the game's shop. */
export function shopGroups(index: ItemIndex, tabs: readonly ShopTab[], tab: string): ItemGroup[] {
  const known = new Set(tabs.filter((entry) => entry.code !== OTHER_TAB).map((entry) => entry.code))
  const items = index.items.filter((item) => buildable(item) && groupOf(item, known) === tab)
  return [...new Set(items.map((item) => item.tier ?? null))]
    .sort((a, b) => Number(a == null) - Number(b == null) || (b ?? 0) - (a ?? 0))
    .map((tier) => ({ tier, items: items.filter((item) => (item.tier ?? null) === tier).sort(shopOrder) }))
}

/**
 * The tab a player's catalogue opens on: the group most of their recorded items come from, leaving out the groups any
 * build takes along, the latest one on a tie; with none, the group of their lane.
 */
export function startTab(
  tabs: readonly ShopTab[],
  steps: readonly BuildStep[],
  lane: Lane | undefined,
  index: ItemIndex,
) {
  const codes = new Set(tabs.map((tab) => tab.code))
  const counts = new Map<string, number>()
  for (const step of steps) {
    const group = index.find(step.item)?.shop?.category
    if (!group || !codes.has(group) || ALONGSIDE.has(group)) continue
    const count = (counts.get(group) ?? 0) + 1
    // Put back at the end, so the group seen latest wins a tie.
    counts.delete(group)
    counts.set(group, count)
  }
  let best: string | null = null
  for (const [group, count] of counts) if (best == null || count >= counts.get(best)!) best = group
  const start = best ?? (lane && LANE_START[lane]) ?? FIRST_START
  return codes.has(start) ? start : (tabs[0]?.code ?? null)
}
