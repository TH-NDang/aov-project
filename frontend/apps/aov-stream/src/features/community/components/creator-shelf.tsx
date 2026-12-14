import { useMemo, useState } from "react"
import { Link } from "react-router"
import { useQueries, useQueryClient } from "@tanstack/react-query"
import type { CommunityProfile, ProfileLink, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { StreamImage } from "../../../components/stream-image"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { isYouTubeChannel } from "../model/channel-model"
import { ChannelVideoCard } from "./channel-video-card"
import { ChannelViewer } from "./channel-viewer"
import "./creator-shelf.css"

/** Pages whose channels one list request asks for; the service takes at most 100. */
const LIST_SIZE = 100
/**
 * Channels read one by one at a time, when the service cannot answer a list (an older service), so a first visit does
 * not ask it for all of them at once.
 */
const AT_ONCE = 6

let running = 0
const waiting: (() => void)[] = []
/** Runs a request when one of the few places is free; a finished request hands its place to the next. */
function inTurn<T>(request: () => Promise<T>): Promise<T> {
  const start =
    running < AT_ONCE ? (running++, Promise.resolve()) : new Promise<void>((resolve) => waiting.push(resolve))
  return start.then(request).finally(() => {
    const next = waiting.shift()
    if (next) next()
    else running--
  })
}

export type Creator = { page: CommunityProfile; link: ProfileLink | null; channel?: YouTubeChannel; failed: boolean }

export const creatorName = (page: CommunityProfile) => page.content?.name || page.code

/**
 * The creators' pages with their YouTube channels. One request asks the service for all of them, and each channel it
 * answers is kept as the channel panel's own answer, so opening a panel needs no wait. When the list cannot be asked
 * for, the channels are read one by one, a few at a time.
 */
export function useCreators(pages: CommunityProfile[]) {
  const queryClient = useQueryClient()
  const listed = useMemo(
    () =>
      pages.map((page) => ({
        page,
        link: page.content?.links.find((link) => isYouTubeChannel(link.url)) ?? null,
      })),
    [pages],
  )
  const parts = useMemo(() => {
    const ids = listed.filter(({ link }) => link).map(({ page }) => page.id)
    return Array.from({ length: Math.ceil(ids.length / LIST_SIZE) }, (_, at) =>
      ids.slice(at * LIST_SIZE, (at + 1) * LIST_SIZE),
    )
  }, [listed])
  const lists = useQueries({
    queries: parts.map((ids) => ({
      queryKey: communityKeys.youtubeChannels(ids),
      queryFn: async () => {
        const answer = await communityApi.youtubeChannels(ids)
        for (const { pageId, url, channel } of answer.items)
          if (channel) queryClient.setQueryData(communityKeys.youtubeChannel(pageId, url), channel)
        return answer
      },
      staleTime: 5 * 60_000,
      retry: false,
    })),
  })
  const oneByOne = lists.some((list) => list.isError)
  const answers = new Map(lists.flatMap((list) => list.data?.items ?? []).map((item) => [item.pageId, item]))
  const listsDone = lists.every((list) => list.isSuccess)
  const channels = useQueries({
    queries: listed.map(({ page, link }) => ({
      queryKey: communityKeys.youtubeChannel(page.id, link?.url ?? ""),
      queryFn: () => inTurn(() => communityApi.youtubeChannel(page.id, link!.url)),
      enabled: !!link && oneByOne,
      staleTime: 5 * 60_000,
      retry: false,
    })),
  })
  const creators: Creator[] = listed.map((entry, at) => {
    const answer = answers.get(entry.page.id)
    const channel = answer?.channel ?? channels[at]?.data ?? undefined
    const failed = !channel && ((listsDone && !!entry.link) || !!channels[at]?.isError)
    return { ...entry, channel, failed }
  })
  return { listed, creators, answered: creators.every((creator) => !creator.link || creator.channel || creator.failed) }
}

/**
 * The newest videos of the channels given, a stream that is on first: shorts and announced streams left out, and at
 * most `perChannel` of one channel, so that one busy channel does not fill the shelf.
 */
export function newestVideos(creators: Creator[], size: number, perChannel: number) {
  return creators
    .flatMap((creator) =>
      (creator.channel?.videos ?? [])
        .filter((video) => !video.shortForm && video.broadcast !== "UPCOMING")
        .slice(0, perChannel)
        .map((video) => ({ creator, video })),
    )
    .sort(
      (a, b) =>
        Number(b.video.broadcast === "LIVE") - Number(a.video.broadcast === "LIVE") ||
        Date.parse(b.video.publishedAt) - Date.parse(a.video.publishedAt),
    )
    .slice(0, size)
}

/** One channel panel for a list of creators: `play` opens it on a video, `player` is the panel to render. */
export function useChannelPlayer() {
  const [viewer, setViewer] = useState<{ creator: Creator; video: YouTubeVideo | null } | null>(null)
  const [viewing, setViewing] = useState(false)
  const play = (creator: Creator, video: YouTubeVideo | null) => {
    setViewer({ creator, video })
    setViewing(true)
  }
  const player = viewer?.creator.link ? (
    <ChannelViewer
      pageId={viewer.creator.page.id}
      link={viewer.creator.link}
      open={viewing}
      onOpenChange={setViewing}
      startWith={viewer.video}
    />
  ) : null
  return { play, player }
}

/** Videos side by side, each with its channel under it; a video plays in its channel's panel. */
export function CreatorShelf({
  videos,
  onPlay,
}: {
  videos: { creator: Creator; video: YouTubeVideo }[]
  onPlay: (creator: Creator, video: YouTubeVideo) => void
}) {
  return (
    <ul className="nc-shelf">
      {videos.map(({ creator, video }) => (
        <li key={video.id} className="nc-shelf-item">
          <ChannelVideoCard video={video} playing={false} onPlay={() => onPlay(creator, video)} />
          <Link className="nc-by" to={`/pages/${creator.page.code}`}>
            <StreamImage
              src={creator.channel?.avatarUrl ?? creator.page.content?.avatarUrl}
              name={creatorName(creator.page)}
              className="nc-by-avatar"
            />
            <span>{creatorName(creator.page)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
