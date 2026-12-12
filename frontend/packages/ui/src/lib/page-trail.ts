/**
 * The pages of a visit, by their entries in the browser's history, for the way up to a page above the one in view: back
 * through the history where the reader came down from it, so it stands as they left it (its filters, its tab, where it
 * was scrolled), and a plain link where they did not.
 */

/** The place of the entry in view in this visit's history, the first page of the visit at 0. */
export const entryIndex = () =>
  typeof window === "undefined" ? 0 : ((window.history.state as { idx?: number } | null)?.idx ?? 0)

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

/** The path of an address, without its query or fragment. */
export function pathOf(address: string) {
  return address.split(/[?#]/u)[0] || "/"
}

/**
 * This tab's trail for one app, kept in session storage under `key` so it outlasts a reload. A browser that keeps
 * nothing starts each visit without it, and a link up then opens its page anew, at its top.
 */
export function storedTrail(key: string) {
  let saved: string | null = null
  try {
    saved = typeof window === "undefined" ? null : window.sessionStorage.getItem(key)
  } catch {
    saved = null
  }
  const memory = trailMemory(saved)
  return {
    /** Writes down the page in view; `opened` when a link brought the reader to it, not Back or Forward. */
    visit(pathname: string, opened: boolean) {
      memory.visit(entryIndex(), pathname, opened)
      try {
        window.sessionStorage.setItem(key, memory.save())
      } catch {
        // The trail then lasts until the next reload.
      }
    },
    /** The step back through the history to the page at `address`, or null where the reader did not come from it. */
    stepBackTo(address: string) {
      return memory.back(entryIndex(), pathOf(address))
    },
  }
}
