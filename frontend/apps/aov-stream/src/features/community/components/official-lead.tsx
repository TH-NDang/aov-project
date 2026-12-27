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

/** The newest videos of the official channels: the first large, the rest as lines beside it. */
export function OfficialLead({ videos: [first, ...rest] }: { videos: readonly FeedVideo[] }) {
  if (!first) return null
  return (
    <div className="ol" data-alone={!rest.length || undefined}>
      <Newest video={first} />
      {rest.length > 0 && (
        <div className="ol-rest">
          {rest.map((video) => (
            <VideoLine key={video.id} video={video} />
          ))}
        </div>
      )}
    </div>
  )
}

function Newest({ video }: { video: FeedVideo }) {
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
        <VideoBy video={video}>
          <MetaFacts facts={facts} />
        </VideoBy>
      </div>
    </article>
  )
}
