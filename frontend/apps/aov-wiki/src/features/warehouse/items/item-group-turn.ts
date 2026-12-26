/** The way the shelves run in for another group: `next` when its tab stands further right, `prev` when further left. */
export type GroupWay = "next" | "prev"

type Group = { code: string }

/** The way from one group's tab to another's; null when either has no tab, so the shelves change without running. */
export function groupWay(groups: readonly Group[], from: string, to: string): GroupWay | null {
  const start = groups.findIndex((group) => group.code === from)
  const end = groups.findIndex((group) => group.code === to)
  if (start < 0 || end < 0 || start === end) return null
  return end > start ? "next" : "prev"
}

/** The group beside another in the tabs' order, if there is one that way. */
export function neighbourGroup(groups: readonly Group[], from: string, step: 1 | -1): string | null {
  const index = groups.findIndex((group) => group.code === from)
  return index < 0 ? null : (groups[index + step]?.code ?? null)
}

/** A finger has to travel this far across the shelves, in pixels, and mostly sideways. */
const SWIPE = 56

/** What a finger's path over the shelves asks for: the next group as it moves left, the one before as it moves right. */
export function swipeStep(dx: number, dy: number): 1 | -1 | null {
  if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 2) return null
  return dx < 0 ? 1 : -1
}
