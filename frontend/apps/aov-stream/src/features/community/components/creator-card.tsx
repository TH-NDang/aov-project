import { Link } from "react-router"
import type { YouTubeVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { roughAgo } from "../../../components/community-ui"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { useCommunitySession } from "../../../lib/stream-auth"
import { videoPath } from "../../../lib/video-paths"
import { compactCount } from "../model/channel-model"
import { creatorName } from "../model/creator-model"
import { VideoCorner, VideoPicture } from "./channel-video-card"
import { FollowChip } from "./follow-chip"
import type { Creator } from "./use-creators"
import "./creator-card.css"

/**
 * A channel as its newest video: the picture and the title open the video where it is watched, the channel's picture
 * and name open its page. A reader who is signed in can follow it here. A phone leaves out the views, which have no
 * room beside the small picture.
 */
export function CreatorCard({ creator, video }: { creator: Creator; video: YouTubeVideo }) {
  const { text, languageTag } = useStreamLocale()
  const signedIn = useCommunitySession().status === "authenticated"
  const compact = usePageLayout() === "compact"
  const { page, channel } = creator
  const name = creatorName(page)
  const to = videoPath({ id: video.id, form: video.shortForm ? "SHORT" : "VIDEO" })
  const count = (value: number) => compactCount(value, languageTag)
  return (
    <li className="cc">
      <Link className="cc-picture" to={to} tabIndex={-1} aria-hidden="true">
        <VideoPicture videoId={video.id} sharp />
        <VideoCorner video={video} />
      </Link>
      <Link className="cc-avatar" to={`/pages/${page.code}`} tabIndex={-1} aria-hidden="true">
        <StreamImage src={channel?.avatarUrl ?? page.content?.avatarUrl} name={name} />
      </Link>
      <div className="cc-words">
        <h3>
          <Link to={to}>{video.title}</Link>
        </h3>
        <Link className="cc-name" to={`/pages/${page.code}`}>
          {name}
        </Link>
        <MetaFacts
          oneLine
          facts={[
            {
              key: "when",
              icon: <StreamIcon name="clock" size={13} />,
              value: roughAgo(video.publishedAt, Date.now(), languageTag),
            },
            !compact &&
              video.viewCount != null && {
                key: "views",
                icon: <StreamIcon name="eye" size={13} />,
                label: text("Lượt xem", "Views"),
                value: count(video.viewCount),
              },
            channel?.subscriberCount != null && {
              key: "subscribers",
              icon: <StreamIcon name="users" size={13} />,
              label: text("Người đăng ký", "Subscribers"),
              value: count(channel.subscriberCount),
            },
          ]}
        />
      </div>
      {signedIn && <FollowChip profile={page} compact />}
    </li>
  )
}
