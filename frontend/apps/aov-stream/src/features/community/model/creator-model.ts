import type { CommunityProfile, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"

type Channel = { page: CommunityProfile; channel?: YouTubeChannel }

export const creatorName = (page: CommunityProfile) => page.content?.name || page.code

/** The video a channel is shown by: the newest it has put out, a stream that is on included. */
export const newestVideo = (channel?: YouTubeChannel): YouTubeVideo | null =>
  channel?.videos.find((video) => video.broadcast !== "UPCOMING") ?? null

/**
 * The channels with something to watch, each once: those live now first, then by how lately they put a video out; and
 * those with none to show, by name.
 */
export function creatorsByNewest<T extends Channel>(creators: readonly T[], locale: string) {
  const shown: { creator: T; video: YouTubeVideo }[] = []
  const quiet: T[] = []
  for (const creator of creators) {
    const video = newestVideo(creator.channel)
    if (video) shown.push({ creator, video })
    else quiet.push(creator)
  }
  shown.sort(
    (a, b) =>
      Number(b.video.broadcast === "LIVE") - Number(a.video.broadcast === "LIVE") ||
      Date.parse(b.video.publishedAt) - Date.parse(a.video.publishedAt),
  )
  quiet.sort((a, b) => creatorName(a.page).localeCompare(creatorName(b.page), locale))
  return { shown, quiet }
}

/** A channel that put nothing out for this long has stopped, and is not shown as one to follow. */
const STOPPED = 365 * 86_400_000

/**
 * The official channels that still publish: those of the reader's region (`home`) first, then the most subscribed.
 * `lead` tells the ones of that region, which are drawn large; the first stands in where the region has none.
 */
export function officialChannels<T extends Channel>(
  channels: readonly T[],
  home: string,
  regionOf: (country?: string | null) => string,
  now = Date.now(),
) {
  const own = (channel: T) => Number(regionOf(channel.page.content?.country) === home)
  return channels
    .flatMap((creator) => {
      const video = newestVideo(creator.channel)
      return video && now - Date.parse(video.publishedAt) < STOPPED ? [{ creator, video }] : []
    })
    .sort(
      (a, b) =>
        own(b.creator) - own(a.creator) ||
        (b.creator.channel?.subscriberCount ?? 0) - (a.creator.channel?.subscriberCount ?? 0),
    )
    .map((entry, at) => ({ ...entry, lead: own(entry.creator) === 1 || at === 0 }))
}
