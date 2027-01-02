import type { CommunityProfile, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { channelActivity, ours, released, type ChannelActivity } from "./channel-activity.ts"

type Channel = { page: CommunityProfile; channel?: YouTubeChannel }

export const creatorName = (page: CommunityProfile) => page.content?.name || page.code

/** The ways to order the list of channels: what is watched most now, what came out last, whom to rely on. */
export const CHANNEL_ORDERS = ["hot", "new", "trusted"] as const
export type ChannelOrder = (typeof CHANNEL_ORDERS)[number]

const DAY = 86_400_000
/** The days "hot" counts views over. */
const WEEK = 7 * DAY
/** Videos a channel's card shows. */
const SHOWN = 3

/** A channel of the list, with the videos its card shows in the order asked for, the first of them large. */
export type ListedChannel<T> = {
  creator: T
  official: boolean
  videos: YouTubeVideo[]
  /** When it last put something out or went live. */
  latestAt: string
  live: boolean
  /** The views its videos of the last seven days have together; 0 where there are none. */
  weekViews: number
  /** The views a video of it usually gets. */
  usualViews: number
}

const views = ({ viewCount }: YouTubeVideo) => viewCount ?? 0
const byViews = (videos: readonly YouTubeVideo[]) => [...videos].sort((a, b) => views(b) - views(a))
const ageOf = (video: YouTubeVideo, now: number) => now - Date.parse(video.publishedAt)

/** The middle of what the videos were watched; those of the last day are still being found, so older ones tell. */
function usualViews(videos: readonly YouTubeVideo[], now: number) {
  const settled = videos.filter((video) => ageOf(video, now) >= DAY)
  const counts = (settled.length ? settled : videos).map(views).sort((a, b) => a - b)
  return counts[Math.floor(counts.length / 2)] ?? 0
}

/** A channel that rests: silent for half a year or more, or busy with another game. */
export type RestingChannel<T> = { creator: T; activity: ChannelActivity }

function listed<T extends Channel>(creator: T, official: boolean, order: ChannelOrder, now: number): ListedChannel<T> {
  const videos = ours(released(creator.channel!.videos))
  const newest = videos[0]!
  const week = videos.filter((video) => ageOf(video, now) < WEEK)
  const best = order === "new" ? videos : order === "hot" ? byViews(week) : byViews(videos)
  return {
    creator,
    official,
    videos: [...best, ...videos.filter((video) => !best.includes(video))].slice(0, SHOWN),
    latestAt: newest.publishedAt,
    live: newest.broadcast === "LIVE",
    weekViews: week.reduce((sum, video) => sum + views(video), 0),
    usualViews: usualViews(videos, now),
  }
}

type Compare = (a: ListedChannel<Channel>, b: ListedChannel<Channel>) => number
const byLatest: Compare = (a, b) => Date.parse(b.latestAt) - Date.parse(a.latestAt)
/** A channel is relied on for how many follow it and how many watch it: a crowd that no longer watches counts little. */
const reach = ({ creator, usualViews }: ListedChannel<Channel>) =>
  Math.max(creator.channel?.subscriberCount ?? 0, 1) * Math.max(usualViews, 1)
const COMPARE: Record<ChannelOrder, Compare> = {
  hot: (a, b) => b.weekViews - a.weekViews || byLatest(a, b),
  new: (a, b) => Number(b.live) - Number(a.live) || byLatest(a, b),
  trusted: (a, b) => Number(b.official) - Number(a.official) || reach(b) - reach(a),
}

/**
 * The channels in the order asked for, each once: those the reader follows apart from the others. Those that rest stand
 * apart from both, the last to fall silent first, except an official channel that stopped, which is left out; `quiet`
 * are the people with nothing to show, by name.
 */
export function channelList<T extends Channel>(
  { organizers, people }: { organizers: readonly T[]; people: readonly T[] },
  {
    order,
    followed,
    locale,
    now = Date.now(),
  }: { order: ChannelOrder; followed: ReadonlySet<string> | null; locale: string; now?: number },
) {
  const channels: ListedChannel<T>[] = []
  const resting: RestingChannel<T>[] = []
  const quiet: T[] = []
  for (const [official, side] of [
    [true, organizers],
    [false, people],
  ] as const)
    for (const creator of side) {
      const activity = channelActivity(creator.channel?.videos ?? [], now)
      if (activity?.state === "active") channels.push(listed(creator, official, order, now))
      else if (!activity) !official && quiet.push(creator)
      else if (!official || activity.state !== "stopped") resting.push({ creator, activity })
    }
  channels.sort(COMPARE[order])
  const isFollowed = ({ creator }: ListedChannel<T>) => !!followed?.has(creator.page.id)
  const since = ({ activity }: RestingChannel<T>) => Date.parse(activity.since ?? "1970-01-01")
  return {
    following: channels.filter(isFollowed),
    others: channels.filter((channel) => !isFollowed(channel)),
    resting: resting.sort((a, b) => since(b) - since(a)),
    quiet: quiet.sort((a, b) => creatorName(a.page).localeCompare(creatorName(b.page), locale)),
  }
}
