import { infiniteQueryOptions } from "@tanstack/react-query"
import type { FeedVideo, FeedVideoChannel, YouTubeUploadForm } from "@aov/community-contracts"
import { communityApi } from "./community-api"
import { communityKeys } from "./community-keys"
import { channelVideo } from "./channel-uploads"

/** A channel with a page on the site: that page, its link to the channel there, and the channel as the feed names it. */
export type ChannelSource = { pageId: string; url: string; channel: FeedVideoChannel }

/** The service reads a channel's lists again every half an hour. */
const FRESH = 5 * 60_000

/**
 * A channel's uploads of one form, newest first, a part at a time. Each is kept as an answer of its own that has grown
 * old, so the page of a video shows its title at once and still reads the rest about it.
 */
export const channelVideosQuery = (source: ChannelSource | null, form: YouTubeUploadForm) =>
  infiniteQueryOptions({
    queryKey: communityKeys.youtubeVideos(source?.pageId ?? "", source?.url ?? "", form),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, client }) => {
      const page = await communityApi.youtubeVideos(source!.pageId, source!.url, { form, pageToken: pageParam })
      for (const video of page.videos) {
        const key = communityKeys.feedVideo(video.id)
        if (!client.getQueryData(key))
          client.setQueryData<FeedVideo>(key, channelVideo(video, source!.channel), { updatedAt: 1 })
      }
      return page
    },
    getNextPageParam: (last) => last.nextPageToken ?? undefined,
    select: ({ pages }) => pages.map(({ videos }) => videos.map((video) => channelVideo(video, source!.channel))),
    enabled: !!source,
    staleTime: FRESH,
    retry: false,
  })
