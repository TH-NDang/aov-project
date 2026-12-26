import { Link } from "react-router"
import type { FeedVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { videoPath } from "../../../lib/video-paths"
import { feedVideoTitle } from "../model/feed-video"
import { useVideoFacts, VideoCorner, VideoPicture } from "./channel-video-card"
import { VideoBy } from "./video-by"
import "./video-card.css"

/** A video as a card: its picture, its title and its facts; `by` names the channel where the list has several. */
export function VideoCard({ video, by = false }: { video: FeedVideo; by?: boolean }) {
  const facts = useVideoFacts(video, "narrow")
  const to = videoPath(video)
  return (
    <article className="vc">
      <Link className="vc-picture" to={to} tabIndex={-1} aria-hidden="true">
        <VideoPicture videoId={video.id} sharp />
        <VideoCorner video={video} />
      </Link>
      <h3 className="vc-title">
        <Link to={to}>{feedVideoTitle(video)}</Link>
      </h3>
      {by && <VideoBy video={video} small />}
      <MetaFacts className="vc-facts" facts={facts} oneLine />
    </article>
  )
}
