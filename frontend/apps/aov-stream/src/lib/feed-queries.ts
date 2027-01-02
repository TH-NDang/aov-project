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
/** A service that has read nothing yet, or not for long, reads behind its answer; it is asked again soon, a few times. */
const SOON = 8_000
const TRIES = 5
/** When to ask again: soon while the answer in hand is not the whole one yet (`partial`). */
const askAgain = ({ dataUpdateCount }: { dataUpdateCount: number }, partial: boolean | undefined) =>
  partial && dataUpdateCount < TRIES ? SOON : false
/**
 * Keeps a list for the next visit, which shows it at once while the new one is read behind it. Broadcasts are not kept:
 * one that is over would be shown as on.
 */
const keptAs = (name: string) => ({ storedAnswer: `stream-feed-${name}@1` })
/** Videos the watch page lists to go on with. */
const AFTER = 12

/** Keeps each video a list brought as its own answer, so opening one shows its title and channel at once. */
function kept<T extends { items: FeedVideo[] }>(client: QueryClient, answer: T) {
  for (const video of answer.items) client.setQueryData(communityKeys.feedVideo(video.id), video)
  return answer
}

/**
 * The videos of the feed of one form, newest first; `about` (`kind:id`) keeps those about one subject, `official` those
 * of the official channels or, when false, of creators and players.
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
    // Nothing about one subject is a whole answer; the feed itself without a video is not.
    meta: about ? undefined : keptAs(`${form}-${official ?? "all"}`),
    refetchInterval: ({ state }) => askAgain(state, !about && state.data?.pages[0]?.items.length === 0),
  })

/**
 * One video of each channel that still publishes, those that did last first: of players, of creators (`PERSON`) or of
 * both, and of one region or all.
 */
export const feedPicksQuery = ({ kind, region, size }: { kind?: "PLAYER" | "PERSON"; region?: string; size: number }) =>
  queryOptions({
    queryKey: communityKeys.feedPicks(kind, region, size),
    queryFn: async ({ client }) =>
      kept(
        client,
        await communityApi.feedPicks({
          ...(kind ? { kind } : {}),
          ...(region ? { region } : {}),
          size: String(size),
        }),
      ),
    staleTime: FRESH,
    meta: region ? undefined : keptAs(`picks-${kind ?? "all"}`),
    refetchInterval: ({ state }) => askAgain(state, !region && state.data?.items.length === 0),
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

/**
 * The videos that follow a player through a match, newest first: those of one player, or those of one match. One that
 * several channels have comes once, as the channel of the reader's language has it where that one does.
 */
export const playerViewsQuery = (whose: { playerId: string } | { seriesId: string }, locale: string) =>
  infiniteQueryOptions({
    queryKey: communityKeys.playerViews(whose, locale),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.playerViews({ ...whose, locale, page: String(pageParam), size: "24" }),
    getNextPageParam: nextPageOf,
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
  refetchInterval: ({ state }) => {
    const checkedAt = state.data && Date.parse(state.data.checkedAt ?? "1970-01-01")
    return askAgain(state, checkedAt !== undefined && Date.now() - checkedAt > 2 * LIVE_FRESH) || LIVE_FRESH
  },
})

/** The official channels of every region, the most subscribed first. */
export const officialChannelsQuery = queryOptions({
  queryKey: communityKeys.officialChannels,
  queryFn: communityApi.officialChannels,
  staleTime: 10 * FRESH,
  meta: keptAs("official-channels"),
  refetchInterval: ({ state }) =>
    askAgain(
      state,
      state.data?.items.every(({ latestAt }) => !latestAt),
    ),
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
    meta: channel ? undefined : keptAs(`official-${form}-${region ?? "all"}`),
    refetchInterval: ({ state }) => askAgain(state, state.data?.pages[0]?.items.length === 0),
  })

export const activePagesQuery = queryOptions({
  queryKey: communityKeys.activePages,
  queryFn: communityApi.activePages,
  staleTime: FRESH,
  meta: keptAs("active-pages"),
  refetchInterval: ({ state }) => askAgain(state, state.data?.items.length === 0),
})
