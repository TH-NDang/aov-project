/** The way the board runs to another group: `next` when its tab stands further right, `prev` when further left. */
export type BoardWay = "next" | "prev"

type Group = { code: string }

/** The way from one group's tab to another's; null when either has no tab, so the board changes without running. */
export function boardWay(groups: readonly Group[], from: string, to: string): BoardWay | null {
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

/** How far a finger travels, in pixels, before its path says whether it turns the board or scrolls the page. */
const SLOP = 10

/** What a finger's path from where it came down asks for; null while it is too short to tell. */
export function fingerPath(dx: number, dy: number): "turn" | "scroll" | null {
  if (Math.abs(dy) >= SLOP && Math.abs(dy) >= Math.abs(dx)) return "scroll"
  if (Math.abs(dx) < SLOP) return null
  return Math.abs(dx) > Math.abs(dy) * 1.5 ? "turn" : "scroll"
}

/** A flick this fast, in pixels a millisecond, turns the board however short it is. */
const FLICK = 0.35

/**
 * Whether the board goes on to the next group once the finger lets go of it, or back: on when it was carried past a
 * third of its width, or flicked that way; back when the finger was already on its way back.
 */
export function goesOver(dx: number, speed: number, width: number): boolean {
  if (Math.abs(speed) >= FLICK) return Math.sign(speed) === Math.sign(dx)
  return Math.abs(dx) > width / 3
}
