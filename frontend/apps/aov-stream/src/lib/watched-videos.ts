import type { FeedVideo } from "@aov/community-contracts"

/**
 * How far this browser has watched a video: the second it was left at or, for a broadcast that was on, the moment it
 * was left, as a player counts the seconds of one in its own way. `done` once it was seen to its end, and from then on.
 */
export type Watched = { second: number; leftAt?: number; done?: true }
export type WatchedVideos = ReadonlyMap<string, Watched>
/** Where a video goes on from, and how much of it is behind the reader: 1 for one seen to its end. */
export type Progress = { second: number; part: number }

const KEY = "aov-stream-watched-videos"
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

const stored = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

let text = stored()
let videos = readWatched(text)
const listeners = new Set<() => void>()

/** Takes in what another tab has written since. */
function recall() {
  const now = stored()
  if (now !== null && now !== text) {
    text = now
    videos = readWatched(now)
  }
  return videos
}

/** The videos watched in this browser. Storage is optional: without it they last as long as the page. */
export const watchedVideos = {
  all: () => videos,
  subscribe(listener: () => void) {
    const heard = ({ key }: StorageEvent) => {
      if (key !== KEY) return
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
  keep(video: Parameters<typeof withWatched>[1], at: Parameters<typeof withWatched>[2]) {
    const next = withWatched(recall(), video, at)
    if (!next) return
    videos = next
    try {
      localStorage.setItem(KEY, JSON.stringify([...next]))
      text = stored()
    } catch {
      /* The page still knows them. */
    }
    for (const listener of listeners) listener()
  },
}
