import type { FeedVideo, LiveNow, LiveVideo, OfficialChannel } from "@aov/community-contracts"
import { GLOBAL_REGION } from "./home-region.ts"
import { progressOf, type WatchedVideos } from "./watched-videos.ts"

/** The region a channel is filed under. */
export const regionOf = ({ channel }: Pick<FeedVideo, "channel">) => channel.region ?? GLOBAL_REGION

const SAYS_LIVE = [/^(?:trực tiếp|live|直播|ถ่ายทอดสด)\s*[:：|–—-]\s*/iu, /^(?:TRỰC TIẾP|LIVE)\s+/u]
const STYLED_LETTERS = /[\u{1D400}-\u{1D7FF}]+/gu

/** A title without the word at its start that says it is live, which the mark on the picture says. */
export function withoutLiveWord(title: string) {
  const plain = title.replace(STYLED_LETTERS, (letters) => letters.normalize("NFKC"))
  return SAYS_LIVE.reduce((words, pattern) => words.replace(pattern, ""), plain).trim() || title
}

/**
 * Broadcasts, those of the reader's region first; each side keeps the order they came in. Two channels of a region
 * often carry the same one under the same title: the second comes after all others.
 */
export function homeFirst<T extends Pick<FeedVideo, "title" | "channel">>(
  items: readonly T[],
  home: string | null | undefined,
) {
  const titles = new Set<string>()
  const again = new Set<T>()
  for (const one of items) {
    if (titles.has(one.title)) again.add(one)
    titles.add(one.title)
  }
  const place = (one: T) => (again.has(one) ? 2 : home && regionOf(one) !== home ? 1 : 0)
  return [...items].sort((a, b) => place(a) - place(b))
}

/** Broadcasts the row of the feed holds; the page behind it has them all. */
const MOST = 12
/** A row with fewer on goes on with those that ended lately, up to this many cards. */
const FILLED = 6
/** How long after its end a broadcast still counts as one that ended lately: an evening's, until the next evening. */
const LATELY = 24 * 60 * 60 * 1000

/**
 * The broadcasts of the feed's row: those on now and, while they are few, recordings of the last day that the reader
 * has not seen to the end, the ones not begun first.
 */
export function liveRow({ live, ended, checkedAt }: LiveNow, home: string | null | undefined, watched: WatchedVideos) {
  const on = homeFirst(live, home).slice(0, MOST)
  const since = Date.parse(checkedAt ?? "") - LATELY
  const left = ended.flatMap((video) => {
    const part = progressOf(watched, video)?.part ?? 0
    return part < 1 && Date.parse(video.publishedAt) > since ? [{ video, begun: part > 0 }] : []
  })
  const unseenFirst = left.sort((a, b) => Number(a.begun) - Number(b.begun)).map(({ video }) => video)
  return { live: on, ended: homeFirst(unseenFirst, home).slice(0, Math.max(0, FILLED - on.length)) }
}

/** The regions named in some lists, the one named most first. */
export function regionsOf(...lists: readonly (readonly Pick<FeedVideo, "channel">[])[]) {
  const counts = new Map<string, number>()
  for (const one of lists.flat()) counts.set(regionOf(one), (counts.get(regionOf(one)) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).map(([region]) => region)
}

/** The broadcasts of one region, or all of them without one. */
export function liveOf(now: LiveNow, region: string | null): LiveNow {
  if (!region) return now
  const kept = <T extends Pick<FeedVideo, "channel">>(items: T[]) => items.filter((one) => regionOf(one) === region)
  return { ...now, live: kept(now.live), upcoming: kept(now.upcoming), ended: kept(now.ended) }
}

/** The regions with an official channel: the reader's first, then as the channels come, those of no region last. */
export function officialRegions(channels: readonly OfficialChannel[], home: string | null) {
  const place = (region: string) => (region === home ? 0 : region === GLOBAL_REGION ? 2 : 1)
  return [...new Set(channels.map(regionOf))].sort((a, b) => place(a) - place(b))
}

/** A broadcast as the watch page reads a video, so that opening one shows its title and channel at once. */
export const asFeedVideo = (video: LiveVideo & { id: string }, broadcast: "LIVE" | "UPCOMING"): FeedVideo => ({
  id: video.id,
  form: "VIDEO",
  title: video.title,
  publishedAt: video.startsAt ?? new Date().toISOString(),
  durationSeconds: null,
  viewCount: video.viewers,
  broadcast,
  subjects: [],
  channel: video.channel,
})
