/**
 * The history of a visit as the reader moves through it: one entry for each page read, whatever was done on it, and
 * the name each entry was read under, for the way back to it.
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

/** The end every title of Stream shares, and the start of the feed's own. */
const SITE = "AOV Stream"

/** The name of a page as its title gives it: what stands before the name of the site, or `home` for the feed. */
export function pageName(title: string, home: string): string | null {
  const parts = title.split(" — ").map((part) => part.trim())
  if (parts[0] === SITE) return home
  const name = parts.at(-1) === SITE ? parts.slice(0, -1).join(" — ") : title.trim()
  return name || null
}

/** Entries whose names are kept; the oldest give way. */
const KEPT = 80

/** The name of each entry of this visit's history, by its place in it, the entry named last at the end. */
export function nameMemory(saved?: string | null) {
  let names: [number, string][] = []
  try {
    const read: unknown = JSON.parse(saved || "[]")
    if (Array.isArray(read))
      names = read.filter(
        (entry): entry is [number, string] =>
          Array.isArray(entry) && typeof entry[0] === "number" && typeof entry[1] === "string",
      )
  } catch {
    // What another version of the app saved is not worth keeping.
  }
  return {
    recall: (index: number) => names.find(([at]) => at === index)?.[1] ?? null,
    remember: (index: number, name: string) => {
      names = [...names.filter(([at]) => at !== index), [index, name] as [number, string]].slice(-KEPT)
    },
    save: () => JSON.stringify(names),
  }
}
