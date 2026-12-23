import { Link } from "react-router"
import type { FeedVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { TimeAgo } from "../../../components/community-ui"
import { postsAboutPath } from "../../../lib/posts-about"
import { useSubjectReferences } from "../../../lib/use-references"
import { videoPath } from "../../../lib/video-paths"
import { feedVideoTitle } from "../model/feed-video"
import { useVideoFacts, VideoCorner, VideoPicture } from "./channel-video-card"
import { SubjectChip } from "./subject-chip"
import { VideoBy } from "./video-by"
import "./video-entry.css"

/**
 * A video on its own in the feed: its picture beside its words, or across the screen over them on a phone. It opens
 * the watch page; the heroes it names lead to everything about them. `besides` is the subject the feed is about.
 */
export function VideoEntry({ video, besides }: { video: FeedVideo; besides?: string }) {
  const title = feedVideoTitle(video)
  const [, views] = useVideoFacts(video)
  const to = videoPath(video)
  return (
    <article className="ve">
      <Link className="ve-picture" to={to} tabIndex={-1} aria-hidden="true">
        <VideoPicture videoId={video.id} sharp />
        <VideoCorner video={video} />
      </Link>
      <div className="ve-words">
        <VideoBy video={video}>
          <TimeAgo value={video.publishedAt} />
        </VideoBy>
        <h3 className="ve-title">
          <Link to={to}>{title}</Link>
        </h3>
        <div className="ve-facts">
          <VideoSubjects subjects={video.subjects} besides={besides} />
          {views && <MetaFacts facts={[views]} />}
        </div>
      </div>
    </article>
  )
}

/** The heroes a video names, each leading to everything about it. */
export function VideoSubjects({ subjects, besides }: { subjects: readonly string[]; besides?: string }) {
  const named = useSubjectReferences(subjects).filter((entity) => `${entity.kind}:${entity.id}` !== besides)
  return named.slice(0, 3).map((entity) => (
    <Link key={entity.id} className="ve-subject" to={postsAboutPath(`${entity.kind}:${entity.id}`)}>
      <SubjectChip entity={entity} />
    </Link>
  ))
}
