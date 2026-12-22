import { NAV_ITEMS, type NavArea, type NavBadgeKey, type NavItem } from "@/app/nav"

export type NavCounts = Partial<Record<NavBadgeKey, number>>

/** How many recently opened pages the overview keeps. */
export const RECENT_LIMIT = 5

/** The areas as one reader sees them: pages they may not open are left out, and so is an area left with none. */
export function areasFor(areas: NavArea[], capabilities: readonly string[]): NavArea[] {
  const allowed = (item: NavItem) => !item.capability || capabilities.includes(item.capability)
  return areas.flatMap((area) => {
    const groups = area.groups
      .map((group) => ({ ...group, items: group.items.filter(allowed) }))
      .filter((group) => group.items.length)
    return groups.length ? [{ ...area, groups }] : []
  })
}

/** What an area's mark says on the rail and the tab bar: the sum of its pages' counts, if any. */
export function areaCount(area: NavArea, counts: NavCounts): number {
  return area.groups
    .flatMap((group) => group.items)
    .reduce((sum, item) => sum + ((item.badge && counts[item.badge]) || 0), 0)
}

/** Puts a page first among the recent ones; the page of today is the overview itself, so it is never listed. */
export function rememberRecent(recent: readonly string[], to: string): string[] {
  if (to === "/") return [...recent]
  return [to, ...recent.filter((entry) => entry !== to)].slice(0, RECENT_LIMIT)
}

/** The recent pages that still exist and that the reader may open, newest first. */
export function recentItems(recent: readonly string[], capabilities: readonly string[]): NavItem[] {
  return recent.flatMap((to) => {
    const item = NAV_ITEMS.find((entry) => entry.to === to && !entry.soon)
    return item && (!item.capability || capabilities.includes(item.capability)) ? [item] : []
  })
}

/** Near the top of a page the phone bar always shows. */
export const BAR_TOP_ZONE = 48
/** How far one scroll down goes before the phone bar slides away. */
export const BAR_HIDE_AFTER = 8
/** How far one scroll back up goes before the phone bar returns: a short pull, not the whole way to the top. */
export const BAR_SHOW_AFTER = 32

/** Where the page was at the last scroll, and how far it has moved in the same direction since it last turned. */
export interface BarScroll {
  hidden: boolean
  last: number
  travel: number
}

export const barAtTop: BarScroll = { hidden: false, last: 0, travel: 0 }

/** The phone bar after the page scrolled to `top`: away while reading down, back after a short scroll up. */
export function followScroll(state: BarScroll, top: number): BarScroll {
  if (top <= BAR_TOP_ZONE) return { hidden: false, last: top, travel: 0 }
  const delta = top - state.last
  if (!delta) return state
  const travel = Math.sign(delta) === Math.sign(state.travel) ? state.travel + delta : delta
  const hidden = travel >= BAR_HIDE_AFTER ? true : travel <= -BAR_SHOW_AFTER ? false : state.hidden
  return { hidden, last: top, travel }
}

/** How long the pointer rests on an area before its pages open, so a pointer only passing over the rail opens nothing. */
export const PEEK_OPEN_DELAY = 90
/** How long the pages stay after the pointer leaves the area and the list, enough to cross the gap between them. */
export const PEEK_CLOSE_DELAY = 250
/** How long another area waits while the pointer crosses it on its way into the open list. */
export const PEEK_AIM_DELAY = 280
/** How far above and below the list a hand that is not quite straight still counts as heading into it. */
export const PEEK_AIM_SLACK = 24

export interface Point {
  x: number
  y: number
}

/** The near edge of the open list, which stands to the right of the rail. */
export interface ListEdge {
  left: number
  top: number
  bottom: number
}

const side = (point: Point, a: Point, b: Point) => (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x)

/**
 * Whether a pointer that moved from `from` to `to` is on its way into the open list: `to` lies in the triangle between
 * `from` and the list's near edge. Crossing another area on that way must not swap the list under the pointer.
 */
export function headsInto(from: Point, to: Point, list: ListEdge, slack = PEEK_AIM_SLACK): boolean {
  if (to.x <= from.x || from.x >= list.left) return false
  const top = { x: list.left, y: list.top - slack }
  const bottom = { x: list.left, y: list.bottom + slack }
  const signs = [side(to, from, top), side(to, top, bottom), side(to, bottom, from)]
  return signs.every((value) => value >= 0) || signs.every((value) => value <= 0)
}
