import { useMemo, useState } from "react"
import { Link } from "react-router"
import { useQueries } from "@tanstack/react-query"
import type { CommunityProfile, ProfileLink, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { StreamImage } from "../../../components/stream-image"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { isYouTubeChannel } from "../model/channel-model"
import { ChannelVideoCard } from "./channel-video-card"
import { ChannelViewer } from "./channel-viewer"
import "./creator-shelf.css"

/** Channels read from YouTube at a time, so a first visit does not ask the service for all of them at once. */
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

/** The creators' pages with their YouTube channels, each read through the service a few at a time. */
export function useCreators(pages: CommunityProfile[]) {
  const listed = useMemo(
    () =>
      pages.map((page) => ({
        page,
        link: page.content?.links.find((link) => isYouTubeChannel(link.url)) ?? null,
      })),
    [pages],
  )
  const channels = useQueries({
    queries: listed.map(({ page, link }) => ({
      queryKey: communityKeys.youtubeChannel(page.id, link?.url ?? ""),
      queryFn: () => inTurn(() => communityApi.youtubeChannel(page.id, link!.url)),
      enabled: !!link,
      staleTime: 5 * 60_000,
      retry: false,
    })),
  })
  const creators: Creator[] = listed.map((entry, at) => ({
    ...entry,
    channel: channels[at]?.data,
    failed: !!channels[at]?.isError,
  }))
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
