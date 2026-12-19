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

/** Which pages a step back may land on: those at a path, or those whose whole address passes a test. */
export type TrailWanted = string | ((address: string) => boolean)

/**
 * The page of each entry of this visit's history, by its place in it: the address the app wrote down for it, its path
 * alone or with the part of it open.
 */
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
    visit(index: number, address: string, opened: boolean) {
      const kept = entries.filter(([at]) => at !== index && !(opened && at > index))
      entries = [...kept, [index, address] as [number, string]].sort(([a], [b]) => a - b).slice(-KEPT)
    },
    /**
     * How far back from `index` the history last holds a page that is `wanted` (a negative step), or null where it does
     * not. A path is wanted whatever part of its page was open.
     */
    back(index: number, wanted: TrailWanted): number | null {
      const takes = typeof wanted === "string" ? (address: string) => pathOf(address) === pathOf(wanted) : wanted
      const at = entries.filter(([place, address]) => place < index && takes(address)).at(-1)?.[0]
      return at == null ? null : at - index
    },
    /** The address written down for the entry at `index`, or null where none was. */
    at: (index: number) => entries.find(([place]) => place === index)?.[1] ?? null,
    save: () => JSON.stringify(entries),
  }
}

/** The path of an address, without its query or fragment. */
export function pathOf(address: string) {
  return address.split(/[?#]/u)[0] || "/"
}

/** Whether the page in view stands exactly at `address`: the same path, the same query in any order, the same fragment. */
export function standsAt(page: { pathname: string; search: string; hash: string }, address: string) {
  const target = new URL(address, "https://page.invalid")
  const query = (search: string) => {
    const params = new URLSearchParams(search)
    params.sort()
    return params.toString()
  }
  return page.pathname === target.pathname && query(page.search) === query(target.search) && page.hash === target.hash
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
    visit(address: string, opened: boolean) {
      memory.visit(entryIndex(), address, opened)
      try {
        window.sessionStorage.setItem(key, memory.save())
      } catch {
        // The trail then lasts until the next reload.
      }
    },
    /** The step back through the history to a page that is `wanted`, or null where the reader did not come from one. */
    stepBackTo(wanted: TrailWanted) {
      return memory.back(entryIndex(), wanted)
    },
    /**
     * The address of the entry `steps` before the one in view (the one just before it unless told), or null at the start
     * of the visit or where none was kept.
     */
    before: (steps = 1) => memory.at(entryIndex() - steps),
  }
}
