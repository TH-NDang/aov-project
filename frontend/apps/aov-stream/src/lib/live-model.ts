import type { FeedVideo, LiveNow, LiveVideo, OfficialChannel } from "@aov/community-contracts"
import { GLOBAL_REGION } from "./home-region.ts"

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
 * The broadcasts that are on, those of the reader's region first; each side keeps the service's order, by viewers. Two
 * channels of a region often carry the same one under the same title: the second comes after all others.
 */
export function homeFirst(items: readonly LiveVideo[], home: string | null | undefined) {
  const titles = new Set<string>()
  const again = new Set<LiveVideo>()
  for (const one of items) {
    if (titles.has(one.title)) again.add(one)
    titles.add(one.title)
  }
  const place = (one: LiveVideo) => (again.has(one) ? 2 : home && regionOf(one) !== home ? 1 : 0)
  return [...items].sort((a, b) => place(a) - place(b))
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
