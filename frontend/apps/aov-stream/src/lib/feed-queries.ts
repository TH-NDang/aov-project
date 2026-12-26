import { infiniteQueryOptions, queryOptions, type QueryClient } from "@tanstack/react-query"
import type { FeedVideo, FeedVideoForm, LiveVideo } from "@aov/community-contracts"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { asFeedVideo } from "./live-model"
import { communityApi } from "./community-api"
import { communityKeys } from "./community-keys"

/** The service answers these from a list it keeps for a minute; asking more often shows nothing new. */
const FRESH = 60_000
/** How often what is broadcast is read again: the service asks YouTube no more often than this. */
const LIVE_FRESH = 5 * FRESH
/** Right after a start the service has nothing to say of broadcasts and other regions; it is asked again soon, a few times. */
const SOON = 8_000
const TRIES = 5
/** Videos the watch page lists to go on with. */
const AFTER = 12

/** Keeps each video a list brought as its own answer, so opening one shows its title and channel at once. */
function kept<T extends { items: FeedVideo[] }>(client: QueryClient, answer: T) {
  for (const video of answer.items) client.setQueryData(communityKeys.feedVideo(video.id), video)
  return answer
}

/**
 * The videos of the feed of one form, newest first; `about` (`kind:id`) keeps those about one subject, `official` those
 * of the official channels or, when false, of the creators.
 */
export const feedVideosQuery = (
  form: FeedVideoForm,
  { about, official }: { about?: string; official?: boolean } = {},
) =>
  infiniteQueryOptions({
    queryKey: communityKeys.feedVideos(form, about, official),
    initialPageParam: 0,
    queryFn: async ({ pageParam, client }) =>
      kept(
        client,
        await communityApi.feedVideos({
          form,
          ...(about ? { about } : {}),
          ...(official === undefined ? {} : { official: String(official) }),
          page: String(pageParam),
          size: "24",
        }),
      ),
    getNextPageParam: nextPageOf,
    staleTime: FRESH,
  })

/** One video by its YouTube id; one that is not of the site's channels is not found, and asking again finds no more. */
export const feedVideoQuery = (videoId: string) =>
  queryOptions({
    queryKey: communityKeys.feedVideo(videoId),
    queryFn: () => communityApi.feedVideo(videoId),
    retry: false,
    staleTime: 10 * FRESH,
  })

export const videosAfterQuery = (videoId: string) =>
  queryOptions({
    queryKey: communityKeys.videosAfter(videoId),
    queryFn: async ({ client }) => kept(client, await communityApi.videosAfter(videoId, AFTER)),
    staleTime: 10 * FRESH,
  })

const known = (video: LiveVideo): video is LiveVideo & { id: string } => video.id !== null

/** What the site's channels broadcast now, soon and lately. */
export const liveNowQuery = queryOptions({
  queryKey: communityKeys.liveNow,
  queryFn: async ({ client }) => {
    const now = await communityApi.liveNow()
    kept(client, {
      items: [
        ...now.live.filter(known).map((video) => asFeedVideo(video, "LIVE")),
        ...now.upcoming.filter(known).map((video) => asFeedVideo(video, "UPCOMING")),
        ...now.ended,
      ],
    })
    return now
  },
  staleTime: LIVE_FRESH,
  refetchInterval: ({ state }) => (state.data?.checkedAt || state.dataUpdateCount >= TRIES ? LIVE_FRESH : SOON),
})

/** The official channels of every region, the most subscribed first. */
export const officialChannelsQuery = queryOptions({
  queryKey: communityKeys.officialChannels,
  queryFn: communityApi.officialChannels,
  staleTime: 10 * FRESH,
  refetchInterval: ({ state }) =>
    state.data?.items.every(({ latestAt }) => !latestAt) && state.dataUpdateCount < TRIES ? SOON : false,
})

/** The official channels' videos of one form, newest first; `region` and `channel` narrow them. */
export const officialVideosQuery = (
  form: FeedVideoForm,
  { region, channel }: { region?: string | null; channel?: string | null } = {},
) =>
  infiniteQueryOptions({
    queryKey: communityKeys.officialVideos(form, region ?? undefined, channel ?? undefined),
    initialPageParam: 0,
    queryFn: async ({ pageParam, client }) =>
      kept(
        client,
        await communityApi.officialVideos({
          form,
          ...(region ? { region } : {}),
          ...(channel ? { channel } : {}),
          page: String(pageParam),
          size: "24",
        }),
      ),
    getNextPageParam: nextPageOf,
    staleTime: LIVE_FRESH,
    refetchInterval: ({ state }) =>
      state.data?.pages[0]?.items.length === 0 && state.dataUpdateCount < TRIES ? SOON : false,
  })

export const activePagesQuery = queryOptions({
  queryKey: communityKeys.activePages,
  queryFn: communityApi.activePages,
  staleTime: FRESH,
})

export const feedTopicsQuery = queryOptions({
  queryKey: communityKeys.feedTopics,
  queryFn: communityApi.feedTopics,
  staleTime: 5 * FRESH,
})
