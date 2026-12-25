/**
 * The game's limits on the items of a build, in one place for every screen that builds or records one: the Wiki's
 * Build page, Admin's review of recommended builds and the match recorder. A hero holds six items. Most may be held
 * twice, as the game's own recommendations sometimes do, but of three shop groups a hero holds one item only: one pair
 * of boots, one jungle item and one support item. A picker offers only what still fits (`itemFits`): while a build
 * holds boots elsewhere, no other boots are shown. frontend/docs/LUAT-BUILD.md tells the rules in words.
 */

/** A hero holds six items. */
export const BUILD_ITEM_SLOTS = 6

/** The shop groups of the items a role needs, the jungle item and the support item, each carried by that role alone. */
export const ROLE_ITEM_GROUPS = ["di-rung", "phu-tro"] as const

/** The shop groups (Wiki item category codes) a hero holds one item of: boots, the jungle item, the support item. */
export const ONE_PER_BUILD_GROUPS = ["toc-chay", ...ROLE_ITEM_GROUPS] as const

/**
 * The shop groups whose items a player buys a step at a time, the first step at the start of the match: boots and the
 * jungle item. A buying path shows their steps by itself; the other items are mostly bought whole.
 */
const STEPPED_GROUPS = ["toc-chay", "di-rung"] as const

/** Whether the items of the group are bought a step at a time. */
export const boughtInSteps = (group: string | null | undefined) =>
  !!group && STEPPED_GROUPS.some((code) => code === group)

/** Whether a hero holds one item of the group at most. */
export const onePerBuild = (group: string | null | undefined) =>
  !!group && ONE_PER_BUILD_GROUPS.some((code) => code === group)

/** What the rules need to know of an item: its shop group. */
export type BuildItemGroup = { group?: string | null }

/**
 * Whether an item may join what the hero holds beside it. `held` is what stays held once it is bought: on a board of
 * slots, the other slots; in a buying path, what is held then without the parts the item is built from, which go into
 * it. An item of a group a hero holds one of fits only while nothing else of that group is held.
 */
export function itemFits(held: readonly (BuildItemGroup | null | undefined)[], item: BuildItemGroup) {
  return !onePerBuild(item.group) || !held.some((other) => other?.group === item.group)
}

/** The items a picker offers: those that fit beside what is held. */
export const itemChoices = <T extends BuildItemGroup>(pool: readonly T[], held: readonly (BuildItemGroup | null)[]) =>
  pool.filter((item) => itemFits(held, item))

/**
 * Slots read from elsewhere (a link, a saved build) kept to what the game allows: an item that does not fit beside the
 * slots before it leaves its slot empty.
 */
export function fitBuildSlots<T extends BuildItemGroup>(slots: readonly (T | null)[]): (T | null)[] {
  return slots.reduce<(T | null)[]>((kept, item) => [...kept, item && itemFits(kept, item) ? item : null], [])
}
