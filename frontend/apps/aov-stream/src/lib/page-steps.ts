/**
 * The history of a visit as the reader moves through it: one entry for each page read, whatever was done on it. The
 * page each entry holds, for the way back to it, is kept by `@aov/ui/lib/page-trail`.
 */

/** Where an address leads: its path, which a step within the page may leave out, and its query. */
export type Address = { pathname?: string; search?: string }

/** Keys of the address that open a view of their own over a page, which Back closes: a post read over the feed. */
const OPENS = ["post"]

/**
 * Whether a step from `from` to `to` adds an entry to the history: it does for another page, and for a view of its own
 * opened over the same one. Another tab, filter, order or game of the page in view takes the place of its entry, so
 * Back leaves the page in one step however much was done on it.
 */
export function addsEntry(from: Address, to: Address): boolean {
  if ((to.pathname ?? from.pathname) !== from.pathname) return true
  const [before, after] = [new URLSearchParams(from.search), new URLSearchParams(to.search)]
  return OPENS.some((key) => after.has(key) && after.get(key) !== before.get(key))
}
