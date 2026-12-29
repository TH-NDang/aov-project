/** The pages the reader has caught up with, each by the moment of the newest thing they have seen of it. */
export type SeenPages = ReadonlyMap<string, number>

const KEY = "aov-stream-seen-pages"
/** Pages remembered, those seen last. */
const KEPT = 200
const NONE: SeenPages = new Map()

/** Reads what was written before; anything that cannot be read starts afresh. */
export function readSeen(text: string | null): SeenPages {
  try {
    const read: unknown = JSON.parse(text || "[]")
    if (!Array.isArray(read)) return NONE
    return new Map(
      read.filter(
        (item: unknown): item is [string, number] =>
          Array.isArray(item) && typeof item[0] === "string" && Number.isFinite(item[1]),
      ),
    )
  } catch {
    return NONE
  }
}

/** What is remembered once a page was seen up to a moment; an older thing of it takes nothing back. */
export function withSeen(pages: SeenPages, id: string, until: number): SeenPages {
  const others = [...pages].filter(([other]) => other !== id)
  return new Map([...others, [id, Math.max(until, pages.get(id) ?? 0)] as const].slice(-KEPT))
}

/** Whether a page has put out something since the reader last caught up with it. */
export const isUnseen = (pages: SeenPages, page: { id: string; latestAt: string }) =>
  Date.parse(page.latestAt) > (pages.get(page.id) ?? 0)

// Without storage the pages are remembered as long as this one is open.
let held = NONE

/** Kept in this browser alone. */
export const seenPages = {
  all(): SeenPages {
    try {
      const text = localStorage.getItem(KEY)
      if (text !== null) held = readSeen(text)
    } catch {
      /* What this page knows is all there is. */
    }
    return held
  },
  see(id: string, until: number) {
    held = withSeen(seenPages.all(), id, until)
    try {
      localStorage.setItem(KEY, JSON.stringify([...held]))
    } catch {
      /* The page still knows them. */
    }
  },
  forget() {
    held = NONE
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* Nothing was kept. */
    }
  },
}
