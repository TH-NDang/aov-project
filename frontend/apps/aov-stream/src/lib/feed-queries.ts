import { infiniteQueryOptions, queryOptions, type QueryClient } from "@tanstack/react-query"
import type { FeedVideo, FeedVideoForm } from "@aov/community-contracts"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { communityApi } from "./community-api"
import { communityKeys } from "./community-keys"

/** The service answers these from a list it keeps for a minute; asking more often shows nothing new. */
const FRESH = 60_000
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
