import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import type { ProfileLink, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { Sheet, SheetContent, SheetTitle } from "@aov/ui/components/sheet"
import { SocialPlatformIcon } from "@aov/ui/components/social-platform-icon"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { music } from "../../../components/music-session"
import { OfficialMark } from "../../../components/official-name"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { watch } from "../../../components/watch-session"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import type { YouTubePlayer } from "@aov/ui/lib/youtube-player"
import { restOf } from "../model/channel-activity"
import { channelVideos, compactCount, splitShorts, subscribeUrl } from "../model/channel-model"
import { useSilence } from "./channel-rest"
import { ChannelVideoCard, ShortCard } from "./channel-video-card"
import { WatchBar, WatchFrame, WatchScreen, upNext } from "./channel-watch"
import { useAutoplay } from "./use-autoplay"
import "./channel-viewer.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

/**
 * A page's YouTube channel inside the site: a panel from the right on wide screens, a screen of its own on phones. It
 * shows the channel's banner, name and counts, its newest videos and shorts, and loads older ones as the reader
 * scrolls. A pressed video opens a watch screen in the panel (the video on top, the channel's other videos under it);
 * going back to the channel keeps it playing in a bar at the foot. Subscribing is only possible on YouTube, so that
 * button opens YouTube.
 */
export function ChannelViewer({
  pageId,
  link,
  open,
  onOpenChange,
  startWith,
}: {
  pageId: string
  link: ProfileLink
  open: boolean
  onOpenChange: (open: boolean) => void
  /** A video pressed outside the panel: the panel opens on its watch screen, and its way back closes the panel. */
  startWith?: YouTubeVideo | null
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" showCloseButton={false} className="pf-channel" aria-describedby={undefined}>
        {open && (
          <ChannelBody
            key={startWith?.id}
            pageId={pageId}
            link={link}
            startWith={startWith ?? null}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function ChannelBody({
  pageId,
  link,
  startWith,
  onClose,
}: {
  pageId: string
  link: ProfileLink
  startWith: YouTubeVideo | null
  onClose: () => void
}) {
  const { text } = useStreamLocale()
  const scroller = useRef<HTMLDivElement>(null)
  const kept = useRef(0)
  const player = useRef<YouTubePlayer | null>(null)
  const [playing, setPlaying] = useState<YouTubeVideo | null>(startWith)
  // The watch screen, or the channel with the video playing on in a bar at its foot.
  const [watching, setWatching] = useState(!!startWith)
  // The watch screen's way back leads to the channel once the reader has been there, out of the panel before.
  const [seenChannel, setSeenChannel] = useState(!startWith)
  const [autoplay, setAutoplay] = useAutoplay()
  // A video that starts with the panel takes the sound from whatever else plays, as a pressed one does.
  useEffect(() => {
    if (!startWith) return
    watch.pause()
    music.yieldTo()
  }, [startWith])
  // The channel comes back where the reader left it.
  useLayoutEffect(() => {
    if (!watching && scroller.current) scroller.current.scrollTop = kept.current
  }, [watching])
  const [olderWanted, setOlderWanted] = useState(false)
  const [solid, setSolid] = useState(false)
  const channel = useQuery({
    queryKey: communityKeys.youtubeChannel(pageId, link.url),
    queryFn: () => communityApi.youtubeChannel(pageId, link.url),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const older = useInfiniteQuery({
    queryKey: communityKeys.youtubeVideos(pageId, link.url),
    queryFn: ({ pageParam }) => communityApi.youtubeVideos(pageId, link.url, { pageToken: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextPageToken ?? undefined,
    enabled: olderWanted,
    staleTime: 5 * 60_000,
    retry: false,
  })

  const data = channel.data
  // Older uploads are asked for only once the reader reaches the end of the newest ones.
  const loader = {
    hasNextPage: !!data?.more && (!older.data || older.hasNextPage),
    isFetching: older.isFetching,
    isError: older.isError,
    fetchNextPage: () => (older.data ? older.fetchNextPage() : Promise.resolve(setOlderWanted(true))),
  }
  const all = data ? channelVideos(data.videos, older.data?.pages ?? []) : []
  const { videos, shorts } = splitShorts(all)
  const [feature, ...rest] = videos
  const name = data?.title || link.label

  /** A pressed video opens the watch screen; the one already open goes on there. */
  function play(video: YouTubeVideo) {
    watch.pause()
    music.yieldTo()
    if (!watching) kept.current = scroller.current?.scrollTop ?? 0
    setPlaying(video)
    setWatching(true)
  }
  function showChannel() {
    setSeenChannel(true)
    setWatching(false)
  }
  /** Once a video ends, the next of its kind plays where the video is, on the screen or in the bar, when left on. */
  function ended() {
    if (!autoplay || !playing) return
    const next = upNext(playing.shortForm ? shorts : videos, playing)[0]
    if (next) setPlaying(next)
  }
  const pressed = (video: YouTubeVideo) => {
    setSeenChannel(true)
    play(video)
  }

  return (
    <>
      {watching && playing && <WatchBar title={name} onBack={seenChannel ? showChannel : onClose} />}
      {playing && (
        <WatchFrame
          key="frame"
          video={playing}
          channelName={name}
          mini={!watching}
          player={player}
          onEnded={ended}
          onExpand={() => play(playing)}
          onClose={() => setPlaying(null)}
        />
      )}
      {watching && playing && (
        <WatchScreen
          video={playing}
          channel={data}
          link={link}
          videos={videos}
          shorts={shorts}
          loader={loader}
          autoplay={autoplay}
          player={player}
          onAutoplay={setAutoplay}
          onPlay={play}
          onChannel={showChannel}
        />
      )}
      <div
        className="pf-channel-scroll"
        ref={scroller}
        hidden={(watching && !!playing) || undefined}
        data-under-mini={(playing && !watching) || undefined}
        onScroll={(event) => setSolid(event.currentTarget.scrollTop > bannerUnderBar(event.currentTarget))}
      >
        <ChannelTop title={name} solid={solid} onClose={onClose} />
        <ChannelHead channel={data} link={link} pending={channel.isPending} />
        {channel.isError ? (
          <div className="pf-channel-state" role="alert">
            <p>{text("Chưa tải được kênh này.", "This channel could not be loaded.")}</p>
            <a className="cp-button" href={link.url} target="_blank" rel="noreferrer">
              {text("Xem trên YouTube", "Watch on YouTube")}
              <StreamIcon name="external" size={14} />
            </a>
          </div>
        ) : channel.isPending ? (
          <div className="pf-channel-skeleton" role="status" aria-label={text("Đang tải kênh", "Loading the channel")}>
            <span data-feature />
            <span />
            <span />
            <span />
            <span />
          </div>
        ) : !all.length ? (
          <p className="pf-channel-state">{text("Kênh chưa có video.", "No videos yet.")}</p>
        ) : (
          <>
            {feature && (
              <ChannelVideoCard video={feature} feature playing={playing?.id === feature.id} onPlay={pressed} />
            )}
            {shorts.length > 0 && (
              <section className="pf-channel-shelf" aria-label="Shorts">
                <h3>Shorts</h3>
                <div className="pf-channel-shorts">
                  {shorts.map((short) => (
                    <ShortCard key={short.id} video={short} playing={playing?.id === short.id} onPlay={pressed} />
                  ))}
                </div>
              </section>
            )}
            {rest.length > 0 && (
              <section className="pf-channel-shelf" aria-label={text("Video", "Videos")}>
                <h3>{text("Video", "Videos")}</h3>
                <div className="pf-channel-grid">
                  {rest.map((video) => (
                    <ChannelVideoCard
                      key={video.id}
                      video={video}
                      playing={playing?.id === video.id}
                      onPlay={pressed}
                    />
                  ))}
                </div>
              </section>
            )}
            <InfiniteScroll
              query={loader}
              rootRef={scroller}
              label={text("Đang tải thêm video", "Loading more videos")}
              retryLabel={text("Tải lại", "Try again")}
            />
          </>
        )}
      </div>
    </>
  )
}

/** How far the list scrolls before the banner is under the top bar. */
function bannerUnderBar(list: HTMLElement) {
  const banner = list.querySelector<HTMLElement>(".pf-channel-banner")
  const bar = list.querySelector<HTMLElement>(".pf-channel-top")
  return (banner?.offsetHeight ?? 0) - (bar?.offsetHeight ?? 0)
}

/**
 * The way out of the panel: a round button over the banner at first. Once the banner has scrolled under it, it becomes a
 * bar with the channel's name, so a phone always shows how to go back.
 */
function ChannelTop({ title, solid, onClose }: { title: string; solid: boolean; onClose: () => void }) {
  const { text } = useStreamLocale()
  const mobile = usePageLayout() === "compact"
  return (
    <div className="pf-channel-top" data-solid={solid || undefined}>
      <button
        type="button"
        className="pf-channel-close"
        data-back={mobile || undefined}
        aria-label={mobile ? text("Quay lại", "Back") : text("Đóng", "Close")}
        onClick={onClose}
      >
        <StreamIcon name={mobile ? "chevronLeft" : "close"} size={mobile ? 24 : 18} />
      </button>
      <strong aria-hidden="true">{title}</strong>
    </div>
  )
}

/** The banner with the channel's picture, name and counts, and the ways to YouTube. */
function ChannelHead({
  channel,
  link,
  pending,
}: {
  channel: YouTubeChannel | undefined
  link: ProfileLink
  pending: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const title = channel?.title || link.label
  const rest = restOf(channel)
  const silent = useSilence()
  const figures = [
    channel?.handle,
    channel?.subscriberCount != null &&
      text(
        `${compactCount(channel.subscriberCount, languageTag)} người đăng ký`,
        `${compactCount(channel.subscriberCount, languageTag)} subscribers`,
      ),
    channel?.videoCount != null &&
      text(
        `${compactCount(channel.videoCount, languageTag)} video`,
        `${compactCount(channel.videoCount, languageTag)} videos`,
      ),
    rest?.since &&
      rest.state !== "elsewhere" &&
      text(`${silent(rest.since)} chưa đăng video`, `${silent(rest.since)} without a new video`),
  ].filter(Boolean)
  return (
    <header className="pf-channel-head" data-pending={pending || undefined}>
      <div className="pf-channel-banner">{channel?.bannerUrl && <img src={channel.bannerUrl} alt="" />}</div>
      <div className="pf-channel-who">
        <StreamImage src={channel?.avatarUrl} name={title} className="pf-channel-avatar" />
        <div>
          <SheetTitle className="pf-channel-title">
            <span>{title}</span>
            {link.official && <OfficialMark official="CHANNEL" />}
          </SheetTitle>
          {figures.length > 0 && (
            <p className="pf-channel-figures">
              <MetaFacts facts={figures.map((value, at) => ({ key: String(at), value }))} />
            </p>
          )}
        </div>
      </div>
      {channel?.description && <p className="pf-channel-about">{channel.description}</p>}
      <div className="pf-channel-actions">
        <a
          className="pf-channel-subscribe"
          href={channel ? subscribeUrl(channel.id) : link.url}
          target="_blank"
          rel="noreferrer"
        >
          <SocialPlatformIcon url="https://www.youtube.com/" size={16} />
          {text("Đăng ký", "Subscribe")}
        </a>
        <a className="cp-button" href={channel?.url ?? link.url} target="_blank" rel="noreferrer">
          {text("Mở YouTube", "Open YouTube")}
          <StreamIcon name="external" size={14} />
        </a>
      </div>
    </header>
  )
}
