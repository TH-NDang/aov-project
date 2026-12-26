import { BUILD_ITEM_SLOTS, fitBuildSlots, type BuildItemGroup } from "@aov/ui/lib/build-items"
import { SET_SLOTS } from "@aov/ui/lib/enchantment-set"
import { isEmptyBuild, readBuildQuery, type BuildQuery } from "../../../lib/build-address.ts"

/**
 * The parts of a build, in the order the game's Prepare screen lists them, then the overview of the whole; the address
 * names the open one (`part=`).
 */
export const BUILD_PARTS = ["items", "enchantments", "arcana", "spell", "overview"] as const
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

/**
 * The five enchantments from the address (`set=`), an unknown code leaving its place empty. A branch chosen before any of
 * its enchantments stands there by its own code (build-set.ts), which names no piece either.
 */
export function readBuildSet(value: string | null, known: (code: string) => boolean): (string | null)[] {
  const codes = (value ?? "").split(",")
  return Array.from({ length: SET_SLOTS }, (_, at) => (codes[at] && known(codes[at]) ? codes[at] : null))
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
