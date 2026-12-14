import { useEffect, useRef, useState, type RefObject } from "react"
import type { ProfileLink, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { OfficialBadge } from "@aov/ui/components/official-badge"
import { SocialPlatformIcon } from "@aov/ui/components/social-platform-icon"
import { openYouTube, type YouTubeFailure, type YouTubePlayer, type YouTubeState } from "@aov/ui/lib/youtube-player"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { compactCount, subscribeUrl, watchUrl } from "../model/channel-model"
import { ShortCard, VideoRow, useVideoFacts } from "./channel-video-card"
import { canFloat, floatVideo } from "./video-float"
import "./channel-watch.css"

type Loader = { hasNextPage: boolean; isFetching: boolean; isError: boolean; fetchNextPage: () => Promise<unknown> }

/**
 * The open video. It stays one frame for as long as the panel is open: across the top of the watch screen, then a bar
 * at the panel's foot while the reader looks through the channel, so the video plays on without loading again. Later
 * videos load into the same frame.
 */
export function WatchFrame({
  video,
  channelName,
  mini,
  player,
  onEnded,
  onExpand,
  onClose,
}: {
  video: YouTubeVideo
  channelName: string
  mini: boolean
  player: RefObject<YouTubePlayer | null>
  onEnded: () => void
  onExpand: () => void
  onClose: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const host = useRef<HTMLDivElement>(null)
  const shown = useRef({ id: video.id, title: video.title })
  const ended = useRef(onEnded)
  const [state, setState] = useState<YouTubeState>("OPENING")
  const [failure, setFailure] = useState<YouTubeFailure | null>(null)
  useEffect(() => {
    ended.current = onEnded
  })
  useEffect(() => {
    if (!host.current) return
    const opened = openYouTube(host.current, {
      videoId: shown.current.id,
      second: 0,
      title: shown.current.title,
      language: languageTag,
      onState: (next) => {
        setState(next)
        if (next === "ENDED") ended.current()
      },
      onFailure: setFailure,
      onAutoplayBlocked: () => setState("PAUSED"),
    })
    player.current = opened
    return () => {
      opened.destroy()
      player.current = null
    }
  }, [languageTag, player])
  useEffect(() => {
    if (shown.current.id === video.id) return
    shown.current = { id: video.id, title: video.title }
    setFailure(null)
    player.current?.load(video.id, 0)
    host.current?.querySelector("iframe")?.setAttribute("aria-label", video.title)
  }, [video.id, video.title, player])

  const playing = state === "PLAYING" || state === "WAITING"
  return (
    <div className="pf-watch-frame" data-mini={mini || undefined} data-short={video.shortForm || undefined}>
      <div className="pf-watch-video" ref={host} />
      {failure && !mini && <WatchFailure video={video} failure={failure} />}
      {mini && (
        <>
          <button
            type="button"
            className="pf-watch-mini-text"
            aria-label={text(`Mở lại video: ${video.title}`, `Back to the video: ${video.title}`)}
            onClick={onExpand}
          >
            <strong>{video.title}</strong>
            <small>{channelName}</small>
          </button>
          <button
            type="button"
            className="hub-icon-button"
            aria-label={playing ? text("Tạm dừng", "Pause") : text("Phát", "Play")}
            onClick={() => (playing ? player.current?.pause() : player.current?.play())}
          >
            <StreamIcon name={playing ? "pause" : "play"} size={16} />
          </button>
          <button
            type="button"
            className="hub-icon-button"
            aria-label={text("Tắt video", "Close video")}
            onClick={onClose}
          >
            <StreamIcon name="close" size={16} />
          </button>
        </>
      )}
    </div>
  )
}

/** Why the video does not play here, and the way to it on YouTube. */
function WatchFailure({ video, failure }: { video: YouTubeVideo; failure: YouTubeFailure }) {
  const { text } = useStreamLocale()
  return (
    <div className="pf-watch-failure" role="alert">
      <p>
        {failure === "FORBIDDEN"
          ? text("Kênh chỉ cho xem video này trên YouTube.", "The channel lets this video play only on YouTube.")
          : failure === "GONE"
            ? text("Video không còn trên YouTube.", "The video is no longer on YouTube.")
            : text("Chưa phát được video ở đây.", "The video could not play here.")}
      </p>
      <a className="cp-button" href={watchUrl(video.id)} target="_blank" rel="noreferrer">
        {text("Xem trên YouTube", "Watch on YouTube")}
        <StreamIcon name="external" size={14} />
      </a>
    </div>
  )
}

/** The bar over the frame: the way back, and whose video it is. */
export function WatchBar({ title, onBack }: { title: string; onBack: () => void }) {
  const { text } = useStreamLocale()
  return (
    <div className="pf-watch-bar">
      <button type="button" className="pf-watch-back" aria-label={text("Quay lại", "Back")} onClick={onBack}>
        <StreamIcon name="chevronLeft" size={24} />
      </button>
      <strong>{title}</strong>
    </div>
  )
}

/**
 * What stands under the frame: the video's title, its exact day and views, its channel, the tools for it, and the
 * channel's other videos to play next (shorts first after a short).
 */
export function WatchScreen({
  video,
  channel,
  link,
  videos,
  shorts,
  loader,
  autoplay,
  player,
  onAutoplay,
  onPlay,
  onChannel,
}: {
  video: YouTubeVideo
  channel: YouTubeChannel | undefined
  link: ProfileLink
  videos: YouTubeVideo[]
  shorts: YouTubeVideo[]
  loader: Loader
  autoplay: boolean
  player: RefObject<YouTubePlayer | null>
  onAutoplay: (on: boolean) => void
  onPlay: (video: YouTubeVideo) => void
  onChannel: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const scroller = useRef<HTMLDivElement>(null)
  const facts = useVideoFacts(video, true)
  const name = channel?.title || link.label
  // A new video starts at the top of what stands under it.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [video.id])
  const others = upNext(videos, video)
  const otherShorts = video.shortForm ? upNext(shorts, video) : []
  return (
    <div className="pf-watch-scroll" ref={scroller}>
      <div className="pf-watch-about">
        <h2>{video.title}</h2>
        <MetaFacts className="pf-watch-facts" facts={facts} />
      </div>
      <div className="pf-watch-channel">
        <button type="button" className="pf-watch-who" onClick={onChannel}>
          <StreamImage src={channel?.avatarUrl} name={name} className="pf-watch-avatar" />
          <span>
            <strong>
              <span>{name}</span>
              {link.official && <OfficialBadge label={text("Kênh chính thức", "Official channel")} />}
            </strong>
            {channel?.subscriberCount != null && (
              <small>
                {text(
                  `${compactCount(channel.subscriberCount, languageTag)} người đăng ký`,
                  `${compactCount(channel.subscriberCount, languageTag)} subscribers`,
                )}
              </small>
            )}
          </span>
        </button>
        <a
          className="pf-channel-subscribe pf-watch-subscribe"
          href={channel ? subscribeUrl(channel.id) : link.url}
          target="_blank"
          rel="noreferrer"
        >
          <SocialPlatformIcon url="https://www.youtube.com/" size={16} />
          {text("Đăng ký", "Subscribe")}
        </a>
      </div>
      <WatchTools video={video} autoplay={autoplay} player={player} onAutoplay={onAutoplay} />
      {otherShorts.length > 0 && (
        <section className="pf-watch-next" aria-label={text("Shorts khác", "More Shorts")}>
          <h3>{text("Shorts khác", "More Shorts")}</h3>
          <div className="pf-watch-shorts">
            {otherShorts.map((short) => (
              <ShortCard key={short.id} video={short} playing={false} onPlay={onPlay} />
            ))}
          </div>
        </section>
      )}
      {others.length > 0 && (
        <section className="pf-watch-next" aria-label={text("Video tiếp theo", "Up next")}>
          <h3>{video.shortForm ? text("Video", "Videos") : text("Tiếp theo", "Up next")}</h3>
          <ul className="pf-watch-rows">
            {others.map((next) => (
              <li key={next.id}>
                <VideoRow video={next} onPlay={onPlay} />
              </li>
            ))}
          </ul>
          <InfiniteScroll
            query={loader}
            rootRef={scroller}
            label={text("Đang tải thêm video", "Loading more videos")}
            retryLabel={text("Tải lại", "Try again")}
          />
        </section>
      )}
    </div>
  )
}

const AUTOPLAY = "aov-stream-autoplay"

/** Whether the next video plays by itself once one ends: on until the reader turns it off, kept in this browser. */
export function useAutoplay() {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(AUTOPLAY) !== "off"
    } catch {
      return true
    }
  })
  const set = (next: boolean) => {
    setOn(next)
    try {
      localStorage.setItem(AUTOPLAY, next ? "on" : "off")
    } catch {
      // Without storage the choice holds until the page is left.
    }
  }
  return [on, set] as const
}

/** The channel's other videos of a kind, the ones after this video first, then the newer ones. */
export function upNext(list: YouTubeVideo[], video: YouTubeVideo) {
  const at = list.findIndex((item) => item.id === video.id)
  if (at < 0) return list
  return [...list.slice(at + 1), ...list.slice(0, at)]
}

/**
 * Tools for the open video: share its link, float it in a window of its own (over other apps, or onto another
 * screen) where the browser can, play the next one by itself, or open it in YouTube's app.
 */
function WatchTools({
  video,
  autoplay,
  player,
  onAutoplay,
}: {
  video: YouTubeVideo
  autoplay: boolean
  player: RefObject<YouTubePlayer | null>
  onAutoplay: (on: boolean) => void
}) {
  const { text } = useStreamLocale()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  async function share() {
    const url = watchUrl(video.id)
    if (navigator.share) {
      // A share the reader called off is not a failure.
      await navigator.share({ title: video.title, url }).catch(() => undefined)
      return
    }
    await navigator.clipboard?.writeText(url)
    setCopied(true)
  }

  return (
    <div className="pf-watch-tools" role="group" aria-label={text("Tiện ích video", "Video tools")}>
      <button type="button" onClick={() => void share()}>
        <StreamIcon name={copied ? "check" : "share"} size={16} />
        {copied ? text("Đã chép liên kết", "Link copied") : text("Chia sẻ", "Share")}
      </button>
      {canFloat() && (
        <button type="button" onClick={() => void floatVideo(video, player.current)}>
          <StreamIcon name="shrink" size={16} />
          {text("Cửa sổ nổi", "Pop out")}
        </button>
      )}
      <button type="button" aria-pressed={autoplay} onClick={() => onAutoplay(!autoplay)}>
        <StreamIcon name="skip" size={16} />
        {text("Tự phát tiếp", "Autoplay")}
      </button>
      <a href={watchUrl(video.id)} target="_blank" rel="noreferrer">
        <SocialPlatformIcon url="https://www.youtube.com/" size={16} />
        {text("Mở YouTube", "Open YouTube")}
      </a>
    </div>
  )
}
