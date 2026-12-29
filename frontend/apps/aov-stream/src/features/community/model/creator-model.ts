import type { CommunityProfile, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"

type Channel = { page: CommunityProfile; channel?: YouTubeChannel }

export const creatorName = (page: CommunityProfile) => page.content?.name || page.code

/** The newest videos a channel is shown by, a stream that is on included and one that is only announced left out. */
export const newestVideos = (channel: YouTubeChannel | undefined, most: number): YouTubeVideo[] =>
  channel?.videos.filter((video) => video.broadcast !== "UPCOMING").slice(0, most) ?? []

/** Videos a channel's card shows. */
const SHOWN = 3
/** A channel that put nothing out for this long has stopped, and is not shown as one to follow. */
const STOPPED = 365 * 86_400_000

/** A channel of the list with the newest videos it put out, the one that is live first of all. */
export type ListedChannel<T> = { creator: T; videos: YouTubeVideo[]; official: boolean }

const isLive = ({ videos }: ListedChannel<unknown>) => videos[0]?.broadcast === "LIVE"
const latest = ({ videos }: ListedChannel<unknown>) => Date.parse(videos[0]!.publishedAt)
const byLatest = (a: ListedChannel<unknown>, b: ListedChannel<unknown>) =>
  Number(isLive(b)) - Number(isLive(a)) || latest(b) - latest(a)

/**
 * The channels in the groups the list shows them by, each channel once: those the reader follows; the official ones
 * that still publish, those of the reader's region (`home`) before the most subscribed; the creators. A live channel
 * leads its group, and all but the official ones go by how lately they put a video out. `quiet` are the creators with
 * nothing to show, by name.
 */
export function channelGroups<T extends Channel>(
  { organizers, creators }: { organizers: readonly T[]; creators: readonly T[] },
  {
    followed,
    home,
    regionOf,
    locale,
    now = Date.now(),
  }: {
    followed: ReadonlySet<string> | null
    home: string
    regionOf: (country?: string | null) => string
    locale: string
    now?: number
  },
) {
  const listed = (channels: readonly T[], official: boolean) =>
    channels.map((creator) => ({ creator, videos: newestVideos(creator.channel, SHOWN), official }))
  const own = ({ creator }: ListedChannel<T>) => Number(regionOf(creator.page.content?.country) === home)
  const size = ({ creator }: ListedChannel<T>) => creator.channel?.subscriberCount ?? 0

  const publishing = listed(organizers, true).filter((one) => one.videos.length && now - latest(one) < STOPPED)
  const people = listed(creators, false)
  const shown = people.filter(({ videos }) => videos.length)
  const isFollowed = ({ creator }: ListedChannel<T>) => !!followed?.has(creator.page.id)
  return {
    following: [...publishing, ...shown].filter(isFollowed).sort(byLatest),
    official: publishing
      .filter((one) => !isFollowed(one))
      .sort((a, b) => own(b) - own(a) || Number(isLive(b)) - Number(isLive(a)) || size(b) - size(a)),
    creators: shown.filter((one) => !isFollowed(one)).sort(byLatest),
    quiet: people
      .filter(({ videos }) => !videos.length)
      .map(({ creator }) => creator)
      .sort((a, b) => creatorName(a.page).localeCompare(creatorName(b.page), locale)),
  }
}
