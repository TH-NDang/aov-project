import { boughtInSteps } from "@aov/ui/lib/build-items"
import type { ItemContent } from "@aov/ui/lib/warehouse-content"

/** What a buying path needs to know of an item. */
export interface PathItem {
  price: number | null
  /** Its shop group. */
  group: string | null
  /** What it is built from. */
  parts: readonly { code: string; quantity: number }[]
}

export type PathItemOf = (code: string) => PathItem | undefined

/** The items of a catalog as the path reads them. */
export function pathItemsOf(
  entries: readonly {
    id: string
    code: string
    content: Pick<ItemContent, "price" | "categoryCode"> & Partial<Pick<ItemContent, "components">>
  }[],
): PathItemOf {
  const codes = new Map(entries.map((entry) => [entry.id, entry.code]))
  const items = new Map(
    entries.map(({ code, content }): [string, PathItem] => [
      code,
      {
        price: content.price,
        group: content.categoryCode,
        parts: (content.components ?? []).flatMap(({ itemId, quantity }) => {
          const part = codes.get(itemId)
          return part ? [{ code: part, quantity }] : []
        }),
      },
    ]),
  )
  return (code) => items.get(code)
}

/** One thing bought on the way to the build: an item of the build, or a part bought by itself before it. */
export interface PathStep {
  code: string
  /** The build's slot the item stands in; null for a part, which goes into a later step. */
  slot: number | null
}

/** Between the parts bought before one item. */
const PART_BREAK = "."
/** A path without a single part; an empty value would read as the usual path. */
const NO_PARTS = "-"

/** The parts of an item, each unit by itself, the ones it is made of directly before what those are made of. */
export function recipeUnits(code: string, itemOf: PathItemOf): string[] {
  const direct = (itemOf(code)?.parts ?? []).flatMap((part) => Array.from({ length: part.quantity }, () => part.code))
  return [...direct, ...direct.flatMap((part) => recipeUnits(part, itemOf))]
}

/**
 * The step each part goes into, -1 for one that nothing after it needs; items of the build go into nothing. As in the
 * game's shop, an item takes every part in the bag that its recipe can use, a part of a part included.
 */
function goesInto(steps: readonly PathStep[], itemOf: PathItemOf) {
  const into = steps.map(() => -1)
  const bag: number[] = []
  steps.forEach((step, at) => {
    const use = (code: string) => {
      for (const part of itemOf(code)?.parts ?? [])
        for (let unit = 0; unit < part.quantity; unit++) {
          const held = bag.findIndex((index) => steps[index]!.code === part.code)
          if (held >= 0) into[bag.splice(held, 1)[0]!] = at
          else use(part.code)
        }
    }
    use(step.code)
    if (step.slot === null) bag.push(at)
  })
  return into
}

/** The item of the build each step ends up in, as the place of that item in the path; -1 for a part that ends in none. */
export function pathGoals(steps: readonly PathStep[], itemOf: PathItemOf) {
  const into = goesInto(steps, itemOf)
  const goal = (at: number): number => (at < 0 || steps[at]!.slot !== null ? at : goal(into[at]!))
  return steps.map((_, at) => goal(at))
}

/** What a step is built from of the steps before it, and the lane beside the path its line runs in. */
export interface PathLink {
  /** The step that is built. */
  into: number
  /** The steps it takes, from the first bought on. */
  parts: number[]
  /** 0 is the lane next to the pictures. */
  lane: number
}

/**
 * The lines from parts to what they become. Two lines that run past each other take lanes of their own, the shorter one
 * the inner lane; a part that is itself built from another carries the line on in the same lane.
 */
export function pathLinks(steps: readonly PathStep[], itemOf: PathItemOf): PathLink[] {
  const into = goesInto(steps, itemOf)
  const links = steps.flatMap((_, at) => {
    const parts = into.flatMap((to, from) => (to === at ? [from] : []))
    return parts.length ? [{ into: at, parts, start: parts[0]! }] : []
  })
  links.sort((a, b) => a.into - a.start - (b.into - b.start))
  const placed: (PathLink & { start: number })[] = []
  for (const link of links) {
    const beside = placed.filter((other) => other.start < link.into && link.start < other.into)
    let lane = 0
    while (beside.some((other) => other.lane === lane)) lane++
    placed.push({ ...link, lane })
  }
  return placed.map(({ into: at, parts, lane }) => ({ into: at, parts, lane }))
}

/** The gold each step still costs, with what the bag holds taken off its price. */
export function pathCosts(steps: readonly PathStep[], itemOf: PathItemOf) {
  const price = (step: PathStep) => itemOf(step.code)?.price ?? 0
  const into = goesInto(steps, itemOf)
  return steps.map((step, at) =>
    Math.max(
      0,
      steps.reduce((left, part, index) => (into[index] === at ? left - price(part) : left), price(step)),
    ),
  )
}

/** The path without the parts that no item of the build uses. */
function keptSteps(steps: readonly PathStep[], itemOf: PathItemOf) {
  const goals = pathGoals(steps, itemOf)
  return steps.filter((_, at) => goals[at]! >= 0)
}

/** The parts a player buys by themselves without being told: the lower boots before the boots, the jungle item's steps. */
function usualParts(code: string, itemOf: PathItemOf): string[] {
  const item = itemOf(code)
  if (!item || !boughtInSteps(item.group)) return []
  return item.parts.flatMap((part) =>
    itemOf(part.code)?.group === item.group ? [...usualParts(part.code, itemOf), part.code] : [],
  )
}

/** The parts of a kept path before the item of each slot. */
const partLists = (value: string) =>
  value.split(",").map((parts) => parts.split(PART_BREAK).filter((code) => code && code !== NO_PARTS))

/** The steps of one slot: the parts bought before its item, then the item. */
const slotSteps = (parts: readonly string[], code: string, slot: number): PathStep[] => [
  ...parts.map((part) => ({ code: part, slot: null })),
  { code, slot },
]

/**
 * The buying path of a build: its items in the order of their slots, which is the order they are bought in, with the
 * parts bought by themselves between them. `value` is the path as the address keeps it (`path=`): for each slot the
 * parts bought just before its item. Without one the path is the usual one. A part nothing uses is left out, so an
 * edited link shows no path the game does not allow.
 */
export function readBuildPath(value: string | null, items: readonly (string | null)[], itemOf: PathItemOf) {
  const lists = value === null ? null : partLists(value)
  const partsAt = (code: string, slot: number) =>
    lists ? (lists[slot] ?? []).filter((part) => itemOf(part)) : usualParts(code, itemOf)
  const steps = items.flatMap((code, slot) => (code ? slotSteps(partsAt(code, slot), code, slot) : []))
  return keptSteps(steps, itemOf)
}

/** The parts before the item of each slot, as the address keeps them. */
function writeParts(steps: readonly PathStep[]) {
  const lists: string[][] = []
  let parts: string[] = []
  for (const { code, slot } of steps) {
    if (slot === null) parts.push(code)
    else {
      lists[slot] = parts
      parts = []
    }
  }
  const value = Array.from(lists, (list) => (list ?? []).join(PART_BREAK)).join(",")
  return value.replace(/,+$/, "") || NO_PARTS
}

/**
 * A path as the build keeps it: the items in their new order, over the slots that hold one, and the parts between them,
 * null when they are the usual ones.
 */
export function writeBuildPath(steps: readonly PathStep[], items: readonly (string | null)[], itemOf: PathItemOf) {
  const slots = items.flatMap((code, slot) => (code ? [slot] : []))
  const next = [...items]
  let bought = 0
  const placed = steps.map((step) => {
    if (step.slot === null) return step
    const slot = slots[bought++]!
    next[slot] = step.code
    return { ...step, slot }
  })
  const path = writeParts(placed)
  return { items: next, path: path === writeParts(readBuildPath(null, next, itemOf)) ? null : path }
}

/**
 * A step moved to another place in the path. A part cannot come after the step it goes into, so it stops just before
 * it; an item moved ahead of its parts takes them along.
 */
export function movePathStep(steps: readonly PathStep[], from: number, to: number, itemOf: PathItemOf): PathStep[] {
  const moved = steps[from]
  if (!moved) return [...steps]
  const into = goesInto(steps, itemOf)
  const last = into[from]! >= 0 ? into[from]! - 1 : steps.length - 1
  const at = Math.min(Math.max(to, 0), last)
  const next = steps.filter((step) => step !== moved)
  next.splice(at, 0, moved)
  const feeds = (index: number): boolean => into[index] === from || (into[index]! >= 0 && feeds(into[index]!))
  const late = steps.filter((step, index) => feeds(index) && next.indexOf(step) > at)
  if (!late.length) return next
  const rest = next.filter((step) => !late.includes(step))
  rest.splice(rest.indexOf(moved), 0, ...late)
  return rest
}

/** How many units of each part are bought by themselves for the item of a slot. */
export function boughtParts(steps: readonly PathStep[], slot: number, itemOf: PathItemOf) {
  const goals = pathGoals(steps, itemOf)
  const bought = new Map<string, number>()
  steps.forEach((step, at) => {
    if (step.slot === null && steps[goals[at]!]?.slot === slot) bought.set(step.code, (bought.get(step.code) ?? 0) + 1)
  })
  return bought
}

/** Buys a part by itself for the item of a slot, as late as the recipe allows; a recipe that is full takes no more. */
export function addPathPart(steps: readonly PathStep[], slot: number, code: string, itemOf: PathItemOf): PathStep[] {
  const item = steps.findIndex((step) => step.slot === slot)
  for (let at = item; at >= 0; at--) {
    const next = [...steps.slice(0, at), { code, slot: null }, ...steps.slice(at)]
    const goals = pathGoals(next, itemOf)
    if (next[goals[at]!]?.slot === slot && !goals.includes(-1)) return next
  }
  return [...steps]
}

/** Takes a part off the path; what was bought for it goes straight into the item. */
export const removePathStep = (steps: readonly PathStep[], at: number, itemOf: PathItemOf) =>
  keptSteps(
    steps.filter((_, index) => index !== at),
    itemOf,
  )

/** Buys one unit fewer of a part for the item of a slot. */
export function dropPathPart(steps: readonly PathStep[], slot: number, code: string, itemOf: PathItemOf): PathStep[] {
  const goals = pathGoals(steps, itemOf)
  const units = steps.flatMap((step, at) =>
    step.slot === null && step.code === code && steps[goals[at]!]?.slot === slot ? [at] : [],
  )
  return units.length ? removePathStep(steps, units.at(-1)!, itemOf) : [...steps]
}

/**
 * The path of a build whose items changed: the reader's own path keeps the parts that still serve and buys a new item as
 * it is usually bought. The usual path stays the usual one.
 */
export function carryBuildPath(
  value: string | null,
  items: readonly (string | null)[],
  next: readonly (string | null)[],
  itemOf: PathItemOf,
) {
  if (value === null) return null
  const lists = partLists(writeParts(readBuildPath(value, items, itemOf)))
  // The parts before an emptied slot are bought before the item after it.
  let waiting: string[] = []
  const steps = next.flatMap((code, slot) => {
    const parts = [...waiting, ...(lists[slot] ?? [])]
    waiting = code ? [] : parts
    if (!code) return []
    return slotSteps(items[slot] === code ? parts : [...parts, ...usualParts(code, itemOf)], code, slot)
  })
  return writeBuildPath(keptSteps(steps, itemOf), next, itemOf).path
}
