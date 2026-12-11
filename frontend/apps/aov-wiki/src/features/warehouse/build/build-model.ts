import { BUILD_ITEM_SLOTS, fitBuildSlots, type BuildItemGroup } from "@aov/ui/lib/build-items"
import { ITEM_STATS } from "@aov/ui/lib/item-description"
import { isEmptyBuild, readBuildQuery, type BuildQuery } from "../../../lib/build-address.ts"
import type { ArcanaStat } from "@aov/ui/lib/arcana-totals"

/** The parts of a build, in the order the game's Prepare screen lists them; the address names the open one (`part=`). */
export const BUILD_PARTS = ["items", "enchantments", "arcana", "spell"] as const
export type BuildPart = (typeof BUILD_PARTS)[number]

export const isBuildPart = (value: string | null): value is BuildPart => BUILD_PARTS.some((part) => part === value)

/** Whether two builds hold the same parts, whatever order the arcana were placed in. */
export function sameBuild(a: BuildQuery, b: BuildQuery) {
  const pieces = (slots: string | null) => (slots ?? "").split(",").filter(Boolean).sort().join(",")
  return a.items === b.items && a.set === b.set && a.spell === b.spell && pieces(a.slots) === pieces(b.slots)
}

/**
 * The six item slots from the address; an unknown code leaves its slot empty, and so does an item the slots before it
 * do not allow beside them, such as a second pair of boots. One item may fill several slots, as builds of the game's
 * own recommendations do. `itemOf` gives the shop group of a known code and nothing for an unknown one.
 */
export function readBuildItems(
  value: string | null,
  itemOf: (code: string) => BuildItemGroup | undefined,
): (string | null)[] {
  const codes = (value ?? "").split(",").slice(0, BUILD_ITEM_SLOTS)
  const slots = Array.from({ length: BUILD_ITEM_SLOTS }, (_, at) => {
    const code = codes[at]?.trim()
    const item = code ? itemOf(code) : undefined
    return code && item ? { code, ...item } : null
  })
  return fitBuildSlots(slots).map((slot) => slot?.code ?? null)
}

/**
 * Puts an item in a slot: the slot asked for, else the first empty one. A full build without a slot asked for is left
 * as it was. Returns the slot the item went to, or null.
 */
export function placeItem(items: readonly (string | null)[], code: string, slot: number | null) {
  const target = slot ?? items.indexOf(null)
  if (target < 0 || target >= BUILD_ITEM_SLOTS) return { items: [...items], slot: null }
  const next = [...items]
  next[target] = code
  return { items: next, slot: target }
}

/** The slot to fill after `from`: the next empty one after it, else the first empty one, else `from` itself. */
export function nextSlot(items: readonly (string | null)[], from: number) {
  const after = items.findIndex((code, at) => at > from && code === null)
  if (after >= 0) return after
  const first = items.indexOf(null)
  return first >= 0 ? first : from
}

/** The gold the build's items cost together, each slot counted. */
export function buildGold(items: readonly (string | null)[], priceOf: (code: string) => number | null | undefined) {
  return items.reduce((total, code) => total + (code ? (priceOf(code) ?? 0) : 0), 0)
}

/** The ids of an enchantment set from its five codes, or null when the codes do not name five known enchantments. */
export function setIdsOf(codes: string | null, records: readonly { id: string; code: string }[]) {
  const found = (codes ?? "").split(",").map((code) => records.find((entry) => entry.code === code)?.id)
  return found.length === 5 && found.every(Boolean) ? (found as string[]) : null
}

/**
 * The build a reader pastes: a link to the Build page, or one of the arcana page or enchantment set links from before
 * the Build page. Null when it names no part, so a stray paste never empties the build on screen.
 */
export function pastedBuild(pasted: string): { hero: string | null; query: BuildQuery } | null {
  let link: URL
  try {
    link = new URL(pasted.trim())
  } catch {
    return null
  }
  const query = readBuildQuery(link.searchParams)
  if (isEmptyBuild(query)) return null
  const segments = link.pathname.split("/").filter(Boolean)
  const tab = segments.findIndex((segment) => ["build", "builds"].includes(segment))
  const hero = tab >= 0 ? (segments[tab + 1] ?? null) : null
  return { hero: hero && decodeURIComponent(hero), query }
}

/** One stat of the whole build: what the items add and what the arcana page adds. */
export interface BuildTotal {
  key: string
  unit: string | null
  items: number
  arcana: number
}

const STAT_ORDER = ITEM_STATS.map((stat) => stat.code)
const unitOf = (unit: string | null) => (unit === "%" || unit === "PERCENT" ? "%" : unit)
const rounded = (value: number) => Math.round(value * 1000) / 1000

/** The stats of the items and of the arcana page added up, one line per stat and unit, in the shared stat order. */
export function buildTotals(
  itemStats: readonly (readonly { key: string; value: number; unit: string | null }[])[],
  arcana: readonly ArcanaStat[],
): BuildTotal[] {
  const totals = new Map<string, BuildTotal>()
  const add = (key: string, unit: string | null, value: number, from: "items" | "arcana") => {
    const id = `${key}|${unitOf(unit) ?? ""}`
    const total = totals.get(id) ?? { key, unit: unitOf(unit), items: 0, arcana: 0 }
    totals.set(id, { ...total, [from]: total[from] + value })
  }
  for (const stats of itemStats) for (const stat of stats) add(stat.key, stat.unit, stat.value, "items")
  for (const total of arcana) add(total.key, total.unit, total.value, "arcana")
  const rank = (key: string) => (STAT_ORDER.includes(key) ? STAT_ORDER.indexOf(key) : STAT_ORDER.length)
  return [...totals.values()]
    .map((total) => ({ ...total, items: rounded(total.items), arcana: rounded(total.arcana) }))
    .sort((a, b) => rank(a.key) - rank(b.key) || a.key.localeCompare(b.key) || (a.unit ? 1 : 0) - (b.unit ? 1 : 0))
}
