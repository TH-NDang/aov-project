import type { FeedVideo } from "@aov/community-contracts"
import { StreamShareButton, streamLink } from "../../../components/stream-share-button"
import { videoPath } from "../../../lib/video-paths"
import { videoPicture } from "../model/channel-model"
import { feedVideoTitle } from "../model/feed-video"

/** Passes on a video by its address here, so who opens it goes on with what follows it. */
export function VideoShare({ video, className }: { video: FeedVideo; className?: string }) {
  return (
    <StreamShareButton
      className={className}
      link={() => ({
        url: streamLink(videoPath(video)),
        title: feedVideoTitle(video),
        image: videoPicture(video.id, "hq720"),
      })}
    />
  )
}
