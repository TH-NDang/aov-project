import { Link } from "react-router"
import type { FeedVideo, LiveVideo } from "@aov/community-contracts"
import { libraryTitle } from "@aov/ui/lib/video-library"
import { roughAgo } from "../../../components/community-ui"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { regionOf, withoutLiveWord } from "../../../lib/live-model"
import { videoPath } from "../../../lib/video-paths"
import { compactCount } from "../model/channel-model"
import { VideoCorner, VideoPicture } from "./channel-video-card"
import "./live-card.css"

/** Where a broadcast is watched: here for one on YouTube, on the page that announced it for one elsewhere. */
export const livePath = ({ id, channel }: LiveVideo) =>
  id ? videoPath({ id, form: "VIDEO" }) : `/pages/${encodeURIComponent(channel.pageCode ?? "")}`

/** Its title without the channel's name at the end, which stands beside it, and without the word for live. */
export const liveTitle = ({ title, channel }: Pick<FeedVideo, "title" | "channel">) =>
  withoutLiveWord(libraryTitle({ title, channel: { title: channel.name } }))

/** The picture of a broadcast, or its channel's where YouTube has none. */
export function LivePicture({ video, sharp = true }: { video: LiveVideo; sharp?: boolean }) {
  return video.id ? (
    <VideoPicture videoId={video.id} sharp={sharp} />
  ) : (
    <StreamImage src={video.channel.avatarUrl} name={video.channel.name} className="lc-channel" />
  )
}

/** That a broadcast is on, and how many follow it where its channel tells; `large` on a large picture. */
export function LiveMark({ viewers, large = false }: { viewers: number | null; large?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  return (
    <span className="lc-mark" data-large={large || undefined}>
      <span className="lc-on">{text("Trực tiếp", "Live")}</span>
      {viewers !== null && (
        <span className="lc-viewers">
          <StreamIcon name="eye" size={13} />
          <span className="sr-only">{text("Đang xem", "Watching")}</span>
          {compactCount(viewers, languageTag)}
        </span>
      )}
    </span>
  )
}

/**
 * A broadcast that is on: its picture under the mark, then whose it is, with the flag of its region, and what. On a
 * phone one that is a `line` of a list has its picture at the left, so that several fit on the screen.
 */
export function LiveCard({ video, line = false }: { video: LiveVideo; line?: boolean }) {
  return (
    <Link className="lc" data-line={line || undefined} to={livePath(video)}>
      <span className="lc-picture">
        <LivePicture video={video} />
        <LiveMark viewers={video.viewers} />
      </span>
      <LiveWords video={video} />
    </Link>
  )
}

/** A broadcast that is over, beside those that are on: when it ended stands where they have their viewers. */
export function EndedCard({ video }: { video: FeedVideo }) {
  const { text, languageTag } = useStreamLocale()
  return (
    <Link className="lc" to={videoPath(video)}>
      <span className="lc-picture">
        <VideoPicture videoId={video.id} sharp />
        <VideoCorner video={video} />
        <span className="lc-mark">
          <span className="lc-over">{text("Xem lại", "Replay")}</span>
          <span className="lc-viewers">{roughAgo(video.publishedAt, Date.now(), languageTag)}</span>
        </span>
      </span>
      <LiveWords video={video} />
    </Link>
  )
}

/** The title comes last, as it takes one line or two: the channels of cards side by side stand on one height. */
function LiveWords({ video }: { video: Pick<FeedVideo, "title" | "channel"> }) {
  const { name, avatarUrl } = video.channel
  return (
    <span className="lc-words">
      <span className="lc-by">
        <StreamImage src={avatarUrl} name={name} className="lc-avatar" />
        <span>{name}</span>
        <RegionMark code={regionOf(video)} size={14} />
      </span>
      <strong className="lc-title">{liveTitle(video)}</strong>
    </span>
  )
}
