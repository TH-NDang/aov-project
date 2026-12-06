/**
 * The history of a visit as the reader moves through it: one entry for each page read, whatever was done on it, and
 * the page each entry holds, for the way back to it.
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

/** Entries whose pages are kept; the oldest give way. */
const KEPT = 80

/** The page of each entry of this visit's history, by its place in it: its path, without the part of it open. */
export function trailMemory(saved?: string | null) {
  let entries: [number, string][] = []
  try {
    const read: unknown = JSON.parse(saved || "[]")
    if (Array.isArray(read))
      entries = read.filter(
        (entry): entry is [number, string] =>
          Array.isArray(entry) && typeof entry[0] === "number" && typeof entry[1] === "string",
      )
  } catch {
    // What another version of the app saved is not worth keeping.
  }
  return {
    /**
     * Writes down the page at `index`. A page `opened` there by a link ends the history: the entries after it, which
     * the browser has let go, go too.
     */
    visit(index: number, pathname: string, opened: boolean) {
      const kept = entries.filter(([at]) => at !== index && !(opened && at > index))
      entries = [...kept, [index, pathname] as [number, string]].sort(([a], [b]) => a - b).slice(-KEPT)
    },
    /** How far back from `index` the history last holds `pathname` (a negative step), or null where it does not. */
    back(index: number, pathname: string): number | null {
      const at = entries.filter(([place, path]) => place < index && path === pathname).at(-1)?.[0]
      return at == null ? null : at - index
    },
    save: () => JSON.stringify(entries),
  }
}
