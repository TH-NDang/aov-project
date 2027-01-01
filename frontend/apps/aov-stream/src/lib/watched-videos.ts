import type { FeedVideo, WatchedPlace } from "@aov/community-contracts"

/**
 * How far the reader has watched a video: the second it was left at or, for a broadcast that was on, the moment it
 * was left, as a player counts the seconds of one in its own way. `done` once it was seen to its end, and from then on.
 */
export type Watched = { second: number; leftAt?: number; done?: true }
export type WatchedVideos = ReadonlyMap<string, Watched>
/** Where a video goes on from, and how much of it is behind the reader: 1 for one seen to its end. */
export type Progress = { second: number; part: number }

/**
 * Where the browser keeps what a guest watched, and what the account signed in here did. The account's is a copy of
 * what the service holds, there so that a page opened anew knows at once, and leaves the browser with the account.
 */
const KEYS = { guest: "aov-stream-watched-videos", account: "aov-stream-account-videos" }
type Whose = keyof typeof KEYS
/** Videos remembered, those watched last. */
const KEPT = 300
/** A video left within these first seconds has not begun; an advertisement before it counts from its own 0. */
const BEGUN = 30
/** Seconds of play after which a broadcast that is on counts as watched rather than looked at. */
const FOLLOWED = 180
/** What may be left of a video seen to its end: a tenth of it, and no more than these seconds. */
const TAIL = 300

const NONE: WatchedVideos = new Map()
const isSecond = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0

/** Reads what was written before; anything that cannot be read starts afresh. */
export function readWatched(text: string | null): WatchedVideos {
  try {
    const read: unknown = JSON.parse(text || "[]")
    if (!Array.isArray(read)) return NONE
    return new Map(
      read.flatMap((item: unknown): [string, Watched][] => {
        if (!Array.isArray(item) || typeof item[0] !== "string" || !item[1] || typeof item[1] !== "object") return []
        const { second, leftAt, done } = item[1] as Record<string, unknown>
        if (!isSecond(second)) return []
        return [[item[0], { second, ...(isSecond(leftAt) && { leftAt }), ...(done === true && { done }) }]]
      }),
    )
  } catch {
    return NONE
  }
}

/** What is remembered once a video has been watched further, or null where that is not worth a note. */
export function withWatched(
  videos: WatchedVideos,
  video: Pick<FeedVideo, "id" | "broadcast">,
  /** The second the player is at, how many it has played since the video was opened, and the time of day. */
  at: { second: number | null; played: number; now: number; ended?: boolean },
): WatchedVideos | null {
  const before = videos.get(video.id)
  const done = before?.done || at.ended ? { done: true as const } : {}
  let next: Watched
  if (video.broadcast) {
    if (at.played < FOLLOWED) return null
    next = { second: 0, leftAt: at.now, ...done }
  } else {
    if (!at.ended && (at.second === null || at.second < BEGUN)) return null
    next = { second: Math.floor(at.second ?? 0), ...done }
  }
  const others = [...videos].filter(([id]) => id !== video.id)
  return new Map([...others, [video.id, next] as const].slice(-KEPT))
}

/** How far a video was watched; null for one not begun and for a broadcast, which has no end yet. */
export function progressOf(
  videos: WatchedVideos,
  {
    id,
    broadcast,
    durationSeconds,
    publishedAt,
  }: Pick<FeedVideo, "id" | "broadcast" | "durationSeconds" | "publishedAt">,
): Progress | null {
  const watched = videos.get(id)
  if (!watched || broadcast) return null
  if (watched.done) return { second: 0, part: 1 }
  if (!durationSeconds) return null
  // YouTube dates the recording of a broadcast by its end.
  const missed = watched.leftAt === undefined ? null : (Date.parse(publishedAt) - watched.leftAt) / 1000
  const second = missed === null ? watched.second : durationSeconds - Math.max(0, missed)
  if (second < BEGUN) return null
  if (durationSeconds - second <= Math.min(durationSeconds / 10, TAIL)) return { second: 0, part: 1 }
  return { second: Math.floor(second), part: second / durationSeconds }
}

/** What the account watched as the service tells it, the video watched last at the end. */
export const watchedPlaces = (places: readonly WatchedPlace[]): WatchedVideos =>
  new Map(
    [...places]
      .reverse()
      .map(({ id, second, leftAt, done }): [string, Watched] => [
        id,
        { second, ...(leftAt && { leftAt: Date.parse(leftAt) }), ...(done && { done }) },
      ]),
  )

const stored = (whose: Whose) => {
  try {
    return localStorage.getItem(KEYS[whose])
  } catch {
    return null
  }
}

// Whether someone is signed in is known only after a moment; an account's copy says that someone was.
let whose: Whose = stored("account") === null ? "guest" : "account"
let text = stored(whose)
let videos = readWatched(text)
/** When this page last noted each video, for what the service did not know yet when it told. */
let noted = new Map<string, number>()
const listeners = new Set<() => void>()

/** Takes in what another tab has written since. */
function recall() {
  const now = stored(whose)
  if (now !== null && now !== text) {
    text = now
    videos = readWatched(now)
  }
  return videos
}

function hold(next: WatchedVideos) {
  videos = next
  try {
    localStorage.setItem(KEYS[whose], JSON.stringify([...next]))
    text = stored(whose)
  } catch {
    /* The page still knows them. */
  }
  for (const listener of listeners) listener()
}

/**
 * The videos the reader watched: a guest's in this browser alone, an account's as `useWatchedAccount` brings them from
 * the service. Storage is optional: without it they last as long as the page.
 */
export const watchedVideos = {
  all: () => videos,
  subscribe(listener: () => void) {
    const heard = ({ key }: StorageEvent) => {
      if (key !== KEYS[whose]) return
      recall()
      listener()
    }
    listeners.add(listener)
    window.addEventListener("storage", heard)
    return () => {
      listeners.delete(listener)
      window.removeEventListener("storage", heard)
    }
  },
  /** Notes how far a video was watched, and answers what is remembered of it now, or null where nothing is new. */
  keep(video: Parameters<typeof withWatched>[1], at: Parameters<typeof withWatched>[2]): Watched | null {
    const next = withWatched(recall(), video, at)
    if (!next) return null
    noted.set(video.id, at.now)
    hold(next)
    return next.get(video.id)!
  },
  /**
   * Turns to what a guest or the account watched; an account's copy goes once nobody is signed in, and the answer is
   * whether it did now.
   */
  turnTo(reader: Whose) {
    if (reader === whose) return false
    if (reader === "guest")
      try {
        localStorage.removeItem(KEYS.account)
      } catch {
        /* Nothing was kept. */
      }
    whose = reader
    noted = new Map()
    text = stored(whose)
    videos = readWatched(text)
    for (const listener of listeners) listener()
    return reader === "guest"
  },
  /** Takes the account's videos from the service, with what this page noted after the service did. */
  take(places: readonly WatchedPlace[]) {
    if (whose !== "account") return
    const told = new Map(places.map(({ id, seenAt }) => [id, Date.parse(seenAt)]))
    const later = [...videos].filter(([id]) => (noted.get(id) ?? 0) > (told.get(id) ?? 0))
    const next = new Map(watchedPlaces(places))
    for (const [id, watched] of later) {
      next.delete(id)
      next.set(id, watched)
    }
    hold(next)
  },
  /** Forgets one video, or all of them. */
  forget(id?: string) {
    if (id === undefined) noted.clear()
    else noted.delete(id)
    hold(id === undefined ? NONE : new Map([...recall()].filter(([other]) => other !== id)))
  },
}
