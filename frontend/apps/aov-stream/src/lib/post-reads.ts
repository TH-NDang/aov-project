/**
 * Which posts this browser already told as read (ADR-093). A guest's are kept for a day, as the service cannot tell one
 * guest from another; an account's only for a while in the page, as the service knows them and a later reading brings
 * the post back to the top of the history.
 */
export type PostReads = ReadonlyMap<string, number>

const KEY = "aov-stream-read-posts"
const DAY = 86_400_000
const WHILE = 600_000
const KEPT = 500

/** Reads what was written before, without what is a day old; anything that cannot be read starts afresh. */
export function readPosts(text: string | null, now: number): PostReads {
  try {
    const read: unknown = JSON.parse(text || "[]")
    if (!Array.isArray(read)) return new Map()
    return new Map(
      read.filter(
        (item: unknown): item is [string, number] =>
          Array.isArray(item) && typeof item[0] === "string" && typeof item[1] === "number" && now - item[1] < DAY,
      ),
    )
  } catch {
    return new Map()
  }
}

/** Whether a reading now is one more, for a guest or an account. */
export const isNewReading = (reads: PostReads, postId: string, now: number, account: boolean) =>
  now - (reads.get(postId) ?? -Infinity) >= (account ? WHILE : DAY)

const ofAccount = new Map<string, number>()
let ofGuest: Map<string, number> | null = null

function guestReads(now: number) {
  try {
    ofGuest = new Map(readPosts(localStorage.getItem(KEY), now))
  } catch {
    ofGuest ??= new Map()
  }
  return ofGuest
}

export const postReads = {
  /** Notes a reading and says whether to tell the service of it. */
  note(postId: string, account: boolean, now = Date.now()) {
    const reads = account ? ofAccount : guestReads(now)
    if (!isNewReading(reads, postId, now, account)) return false
    reads.delete(postId)
    reads.set(postId, now)
    if (!account) keep([...reads].slice(-KEPT))
    return true
  },
  /** Takes back a reading the service did not hear of. */
  undo(postId: string, account: boolean) {
    const reads = account ? ofAccount : guestReads(Date.now())
    reads.delete(postId)
    if (!account) keep([...reads])
  },
}

function keep(reads: [string, number][]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(reads))
  } catch {
    /* The page still knows them. */
  }
}
