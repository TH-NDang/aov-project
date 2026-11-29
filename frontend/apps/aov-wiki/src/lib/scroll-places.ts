/** Where the reader stood on one entry of the history, and how many rows of its list were drawn. */
export interface EntryPlace {
  top?: number
  rows?: { scope: string; count: number }
}

/** Entries whose places are kept; the oldest give way. */
const KEPT = 60

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0

function readPlace(value: unknown): EntryPlace | undefined {
  if (!value || typeof value !== "object") return undefined
  const { top, rows } = value as Record<string, unknown>
  const place: EntryPlace = {}
  if (isCount(top)) place.top = top
  if (rows && typeof rows === "object") {
    const { scope, count } = rows as Record<string, unknown>
    if (typeof scope === "string" && isCount(count)) place.rows = { scope, count }
  }
  return place.top === undefined && !place.rows ? undefined : place
}

/** The places of this tab, the entry written last at the end. `saved` is what `save` gave before a reload. */
export function placeMemory(saved?: string | null) {
  const places = new Map<string, EntryPlace>()
  try {
    const read: unknown = JSON.parse(saved || "{}")
    for (const [entry, value] of Object.entries(read ?? {})) {
      const place = readPlace(value)
      if (place) places.set(entry, place)
    }
  } catch {
    // What another version of the app saved is not worth keeping.
  }
  return {
    recall: (entry: string): EntryPlace | undefined => places.get(entry),
    remember: (entry: string, place: EntryPlace) => {
      const next = { ...places.get(entry), ...place }
      places.delete(entry)
      places.set(entry, next)
      for (const oldest of places.keys()) {
        if (places.size <= KEPT) break
        places.delete(oldest)
      }
    },
    save: () => JSON.stringify(Object.fromEntries(places)),
  }
}

/**
 * The name of a history entry. The first page of a tab has no key of its own ("default"), so its address tells it
 * apart from the first page of an earlier visit in the same tab.
 */
export function entryName(location: { key: string; pathname: string; search: string }) {
  return location.key === "default" ? `default:${location.pathname}${location.search}` : location.key
}

export type ScrollArrival = "restore" | "top" | "stay"

/**
 * What the window does when the location changes. Going back or forward returns to where the reader stood, unless the
 * address names a part of the page to show; opening another page starts at its top; a step inside a page, such as a
 * tab or a filter, leaves the scroll as it is.
 */
export function scrollArrival(step: {
  action: "POP" | "PUSH" | "REPLACE"
  pageChanged: boolean
  hash: string
  place: number | undefined
}): ScrollArrival {
  if (step.action === "POP" && !step.hash && step.place !== undefined) return "restore"
  return step.pageChanged ? "top" : "stay"
}

/** The rows a list draws when its entry is shown again: as many as were drawn before, for the same list. */
export function keptRows(place: EntryPlace | undefined, scope: string) {
  return place?.rows?.scope === scope ? place.rows.count : 0
}
