import { Link } from "react-router"
import type { FeedVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { videoPath } from "../../../lib/video-paths"
import { feedVideoTitle } from "../model/feed-video"
import { useVideoFacts, VideoCorner, VideoPicture } from "./channel-video-card"
import { VideoBy } from "./video-by"
import "./video-line.css"

/**
 * A video as a line among others: a small picture, then its title, its channel unless `by` is false, and its facts.
 * `replaces` takes the place of the page it is opened from, so Back leaves the videos rather than going through each.
 */
export function VideoLine({
  video,
  by = true,
  replaces = false,
}: {
  video: FeedVideo
  by?: boolean
  replaces?: boolean
}) {
  const facts = useVideoFacts(video, "narrow")
  const to = videoPath(video)
  return (
    <article className="vl">
      <Link className="vl-picture" to={to} replace={replaces} tabIndex={-1} aria-hidden="true">
        <VideoPicture videoId={video.id} sharp={false} />
        <VideoCorner video={video} />
      </Link>
      <div className="vl-words">
        <h3 className="vl-title">
          <Link to={to} replace={replaces}>
            {feedVideoTitle(video)}
          </Link>
        </h3>
        {by && <VideoBy video={video} small />}
        <MetaFacts className="vl-facts" facts={facts} oneLine />
      </div>
    </article>
  )
}
