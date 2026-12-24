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
