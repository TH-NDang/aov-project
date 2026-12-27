import { useState, type CSSProperties } from "react"
import type { YouTubeVideo } from "@aov/community-contracts"
import { currentTimeZone, formatInZone } from "@aov/ui/lib/time-zone"
import { roughAgo } from "../../../components/community-ui"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatchedVideos } from "../../../lib/use-watched-videos"
import { progressOf } from "../../../lib/watched-videos"
import { compactCount, videoLength, videoPicture } from "../model/channel-model"
import "./channel-video-card.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

type CardProps = { video: YouTubeVideo; playing: boolean; onPlay: (video: YouTubeVideo) => void }

/**
 * An upload of the channel. The newest one is the `feature`: its picture fills the width and its title lies over the
 * picture; the others sit in a grid with the title below. A short has a tall card of its own, in a row that swipes.
 */
export function ChannelVideoCard({ video, playing, onPlay, feature = false }: CardProps & { feature?: boolean }) {
  const { text } = useStreamLocale()
  const facts = useVideoFacts(video)
  return (
    <button
      type="button"
      className="pf-video"
      data-feature={feature || undefined}
      data-playing={playing || undefined}
      aria-pressed={playing}
      aria-label={text(`Phát video: ${video.title}`, `Play video: ${video.title}`)}
      onClick={() => onPlay(video)}
    >
      <span className="pf-video-picture">
        <VideoPicture videoId={video.id} sharp={feature} />
        <VideoCorner video={video} />
        {playing ? (
          <span className="pf-video-now">{text("Đang phát", "Playing")}</span>
        ) : (
          feature && (
            <span className="pf-video-play" aria-hidden="true">
              <StreamIcon name="play" size={22} />
            </span>
          )
        )}
      </span>
      <span className="pf-video-text">
        <span className="pf-video-title">{video.title}</span>
        <MetaFacts className="pf-video-meta" facts={facts} />
      </span>
    </button>
  )
}

/**
 * When a video came out and how often it was watched, as the facts under its title: in round words on a card
 * ("3 months ago", "1.2K views"), the count alone on a `narrow` line, or the exact day and count where the video is
 * open.
 */
export function useVideoFacts(
  video: Pick<YouTubeVideo, "publishedAt" | "viewCount">,
  form: "card" | "narrow" | "exact" = "card",
) {
  const { text, languageTag } = useStreamLocale()
  const exact = form === "exact"
  const when = exact
    ? formatInZone(
        video.publishedAt,
        currentTimeZone(),
        { day: "numeric", month: "long", year: "numeric" },
        languageTag,
      )
    : roughAgo(video.publishedAt, Date.now(), languageTag)
  const count =
    video.viewCount == null
      ? null
      : exact
        ? video.viewCount.toLocaleString(languageTag)
        : compactCount(video.viewCount, languageTag)
  const eye = <StreamIcon name="eye" size={13} />
  const views =
    form === "narrow"
      ? { label: text("Lượt xem", "Views"), value: count }
      : { value: text(`${count} lượt xem`, `${count} views`) }
  return [
    when && { key: "when", icon: <StreamIcon name="clock" size={13} />, value: when },
    count != null && { key: "views", icon: eye, ...views },
  ]
}

export function ShortCard({ video, playing, onPlay }: CardProps) {
  const { text, languageTag } = useStreamLocale()
  return (
    <button
      type="button"
      className="pf-short"
      data-playing={playing || undefined}
      aria-pressed={playing}
      aria-label={text(`Phát short: ${video.title}`, `Play short: ${video.title}`)}
      onClick={() => onPlay(video)}
    >
      <VideoPicture videoId={video.id} sharp={false} />
      <span className="pf-short-text">
        <span className="pf-short-title">{video.title}</span>
        {video.viewCount != null && (
          <span className="pf-short-views">
            <StreamIcon name="eye" size={12} />
            {compactCount(video.viewCount, languageTag)}
          </span>
        )}
      </span>
    </button>
  )
}

/**
 * What a picture says of its video: that a stream is on or announced, that the reader has seen it to its end, else how
 * long it is and how much of it was watched. A list of `watched` videos says the length of all of them.
 */
export function VideoCorner({
  video,
  watched = false,
}: {
  video: Pick<YouTubeVideo, "id" | "broadcast" | "durationSeconds" | "publishedAt">
  watched?: boolean
}) {
  const { text } = useStreamLocale()
  const part = progressOf(useWatchedVideos(), video)?.part
  if (video.broadcast === "LIVE") return <span className="pf-video-live">{text("Trực tiếp", "Live")}</span>
  if (video.broadcast === "UPCOMING") return <span className="pf-video-length">{text("Sắp phát", "Upcoming")}</span>
  if (part === 1 && !watched) return <span className="pf-video-length">{text("Đã xem", "Watched")}</span>
  return (
    <>
      {!!video.durationSeconds && <span className="pf-video-length">{videoLength(video.durationSeconds)}</span>}
      {part && (
        <span className="pf-video-watched" style={{ "--watched": part } as CSSProperties}>
          <span className="sr-only">
            {part === 1 ? text("Đã xem", "Watched") : text("Đang xem dở", "Partly watched")}
          </span>
        </span>
      )}
    </>
  )
}

/** The 1280px picture where one exists; YouTube answers a missing one with a 120px blank, which the small one replaces. */
export function VideoPicture({ videoId, sharp }: { videoId: string; sharp: boolean }) {
  const [size, setSize] = useState<"hq720" | "mqdefault">(sharp ? "hq720" : "mqdefault")
  return (
    <img
      src={videoPicture(videoId, size)}
      alt=""
      loading="lazy"
      decoding="async"
      onLoad={(event) => size === "hq720" && event.currentTarget.naturalWidth <= 120 && setSize("mqdefault")}
      onError={() => size === "hq720" && setSize("mqdefault")}
    />
  )
}

/** A video as a row: its picture on the left, title and facts beside it. */
export function VideoRow({ video, onPlay }: { video: YouTubeVideo; onPlay: (video: YouTubeVideo) => void }) {
  const { text } = useStreamLocale()
  const facts = useVideoFacts(video)
  return (
    <button
      type="button"
      className="pf-vrow"
      aria-label={text(`Phát video: ${video.title}`, `Play video: ${video.title}`)}
      onClick={() => onPlay(video)}
    >
      <span className="pf-vrow-picture">
        <VideoPicture videoId={video.id} sharp={false} />
        <VideoCorner video={video} />
      </span>
      <span className="pf-vrow-text">
        <span className="pf-vrow-title">{video.title}</span>
        <MetaFacts className="pf-vrow-meta" facts={facts} />
      </span>
    </button>
  )
}
