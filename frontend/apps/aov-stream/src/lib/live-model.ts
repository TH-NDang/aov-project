import type { FeedVideo, LiveNow, LiveVideo, OfficialChannel } from "@aov/community-contracts"
import { GLOBAL_REGION } from "./home-region.ts"

/** The region a channel is filed under. */
export const regionOf = ({ channel }: Pick<FeedVideo, "channel">) => channel.region ?? GLOBAL_REGION

/** The broadcasts that are on, those of the reader's region first; each side keeps the service's order, by viewers. */
export const homeFirst = <T extends Pick<FeedVideo, "channel">>(
  items: readonly T[],
  home: string | null | undefined,
) =>
  home ? [...items.filter((one) => regionOf(one) === home), ...items.filter((one) => regionOf(one) !== home)] : items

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

/** The regions with an official channel, the reader's first, then as the channels come. */
export function officialRegions(channels: readonly OfficialChannel[], home: string | null) {
  const regions = [...new Set(channels.map(regionOf))]
  return home && regions.includes(home) ? [home, ...regions.filter((region) => region !== home)] : regions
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
