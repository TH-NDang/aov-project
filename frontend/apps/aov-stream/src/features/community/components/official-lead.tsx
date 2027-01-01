import { Link } from "react-router"
import type { FeedVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { StreamIcon } from "../../../components/stream-icon"
import { videoPath } from "../../../lib/video-paths"
import { feedVideoTitle } from "../model/feed-video"
import { useVideoFacts, VideoCorner, VideoPicture } from "./channel-video-card"
import { VideoBy } from "./video-by"
import { VideoLine } from "./video-line"
import "./official-lead.css"

/**
 * The newest videos of official channels: the first large, the rest as lines beside it. `by` names the channel of
 * each, which the page of a single one does not need.
 */
export function OfficialLead({ videos: [first, ...rest], by = true }: { videos: readonly FeedVideo[]; by?: boolean }) {
  if (!first) return null
  return (
    <div className="ol" data-alone={!rest.length || undefined}>
      <Newest video={first} by={by} />
      {rest.length > 0 && (
        <div className="ol-rest">
          {rest.map((video) => (
            <VideoLine key={video.id} video={video} by={by} />
          ))}
        </div>
      )}
    </div>
  )
}

/** The place of the lead while its videos are read, as tall as they will be. */
export function OfficialLeadGhost({ lines, label }: { lines: number; label: string }) {
  return (
    <div className="ol" role="status" aria-label={label}>
      <div className="ol-newest">
        <span className="hub-skeleton ol-picture" />
        <span className="hub-skeleton ol-ghost" />
      </div>
      <div className="ol-rest">
        {Array.from({ length: lines }, (_, at) => (
          <span key={at} className="hub-skeleton ol-ghost" />
        ))}
      </div>
    </div>
  )
}

function Newest({ video, by }: { video: FeedVideo; by: boolean }) {
  const facts = useVideoFacts(video)
  const to = videoPath(video)
  return (
    <article className="ol-newest">
      <Link className="ol-picture" to={to} tabIndex={-1} aria-hidden="true">
        <VideoPicture videoId={video.id} sharp />
        <VideoCorner video={video} />
        <span className="ol-play">
          <StreamIcon name="play" size={26} />
        </span>
      </Link>
      <div className="ol-words">
        <h2>
          <Link to={to}>{feedVideoTitle(video)}</Link>
        </h2>
        {by ? (
          <VideoBy video={video}>
            <MetaFacts facts={facts} />
          </VideoBy>
        ) : (
          <MetaFacts className="ol-facts" facts={facts} />
        )}
      </div>
    </article>
  )
}
