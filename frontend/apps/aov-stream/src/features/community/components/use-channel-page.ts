import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import type {
  CommunityProfile,
  FeedVideo,
  LiveVideo,
  ProfileLink,
  YouTubeChannel,
  YouTubeUploadForm,
} from "@aov/community-contracts"
import { regionKey } from "../../../components/community-ui"
import { channelVideo, uploadForm } from "../../../lib/channel-uploads"
import { channelVideosQuery, type ChannelSource } from "../../../lib/channel-videos"
import { liveNowQuery } from "../../../lib/feed-queries"
import { officialOf } from "../../../lib/official"
import { restOf, type ChannelActivity } from "../model/channel-activity"
import { ownBroadcasts } from "../model/channel-model"
import { liveTitle } from "../model/feed-video"

/** One of the channel's lists: what was read of it, whether its first part is on its way, and what reads on. */
export type ChannelList = {
  items: FeedVideo[]
  reading: boolean
  more: Pick<ReturnType<typeof useInfiniteQuery>, "hasNextPage" | "isFetching" | "isError" | "fetchNextPage">
}

/** What the page of a channel shows of it. */
export type ChannelPage = {
  /** Set for a channel that rests. */
  rest: ChannelActivity | null
  live: LiveVideo[]
  upcoming: LiveVideo[]
  /** Whether what is broadcast is still being read. */
  asking: boolean
  lists: Record<YouTubeUploadForm, ChannelList>
}

/** Whether a page is there for its channel: an official one or a creator's. A team's or a player's is about play. */
export const isChannelPage = (profile: CommunityProfile) =>
  officialOf(profile) === "CHANNEL" || !!profile.content?.personRoles?.includes("CREATOR")

/** A page's channel as the feed names it; `youtube` lends its picture and id once it is read. */
export function channelSourceOf(
  profile: CommunityProfile,
  link: ProfileLink,
  youtube: YouTubeChannel | undefined,
): ChannelSource {
  const content = profile.content!
  return {
    pageId: profile.id,
    url: link.url,
    channel: {
      id: youtube?.id ?? profile.id,
      name: content.name,
      avatarUrl: content.avatarUrl || youtube?.avatarUrl || null,
      url: link.url,
      official: officialOf(profile) === "CHANNEL",
      pageId: profile.id,
      pageCode: profile.code,
      pageKind: profile.kind,
      region: regionKey(content.country) || null,
    },
  }
}

/** The channel a page is there for: its broadcasts and its lists. Nothing is read, and null given, for other pages. */
export function useChannelPage(
  profile: CommunityProfile,
  { link, channel }: { link: ProfileLink | null; channel: YouTubeChannel | undefined },
): ChannelPage | null {
  const source = link && isChannelPage(profile) ? channelSourceOf(profile, link, channel) : null
  const now = useQuery({ ...liveNowQuery, enabled: !!source })
  const videos = useChannelList(source, "VIDEO", channel)
  const shorts = useChannelList(source, "SHORT", channel)
  const broadcasts = useChannelList(source, "LIVE", channel)
  if (!source) return null
  return {
    rest: restOf(channel),
    ...ownBroadcasts(now.data, profile),
    // One failed try is enough to go on without it: the videos do not wait for the tries after it.
    asking: now.isPending && !now.failureCount,
    lists: {
      VIDEO: videos,
      SHORT: shorts,
      // The word that a broadcast is live stands at the head of its title long after it is over.
      LIVE: { ...broadcasts, items: broadcasts.items.map((video) => ({ ...video, title: liveTitle(video) })) },
    },
  }
}

/** A list that cannot be read shows those of the channel's newest uploads that belong in it. */
function useChannelList(
  source: ChannelSource | null,
  form: YouTubeUploadForm,
  channel: YouTubeChannel | undefined,
): ChannelList {
  const query = useInfiniteQuery(channelVideosQuery(source, form))
  const newest = () =>
    channel?.videos
      .filter((video) => uploadForm(video) === form && video.broadcast !== "UPCOMING")
      .map((video) => channelVideo(video, source!.channel)) ?? []
  return {
    items: query.data?.flat() ?? (query.isError ? newest() : []),
    reading: query.isPending,
    more: query,
  }
}
