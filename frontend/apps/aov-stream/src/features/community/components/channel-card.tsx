import { Link } from "react-router"
import type { YouTubeVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { regionKey } from "../../../components/community-ui"
import { OfficialName } from "../../../components/official-name"
import { RegionMark } from "../../../components/region-mark"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { competitionRegionName } from "../../../lib/competition-filters"
import { GLOBAL_REGION } from "../../../lib/home-region"
import { profilePath } from "../../../lib/seo/page-meta"
import { useCommunitySession } from "../../../lib/stream-auth"
import { videoPath } from "../../../lib/video-paths"
import { compactCount } from "../model/channel-model"
import { creatorName, type ListedChannel } from "../model/creator-model"
import { feedVideoTitle, liveTitle } from "../model/feed-video"
import { useVideoFacts, VideoCorner, VideoPicture } from "./channel-video-card"
import { FollowChip } from "./follow-chip"
import type { Creator } from "./use-creators"
import "./channel-card.css"

const titleOf = ({ title, broadcast }: YouTubeVideo, name: string) =>
  (broadcast === "LIVE" ? liveTitle : feedVideoTitle)({ title, channel: { name } })
const watchPath = (video: YouTubeVideo) => videoPath({ id: video.id, form: video.shortForm ? "SHORT" : "VIDEO" })

/**
 * A channel of the list: who it is and the way to its page, over the newest videos it put out, the first of them large
 * with its title. `flag` adds its region, where channels of several regions stand together. A phone has the videos as
 * three small pictures in a row, so that forty channels stay a few screens.
 */
export function ChannelCard({ creator, videos, official, flag }: ListedChannel<Creator> & { flag: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const signedIn = useCommunitySession().status === "authenticated"
  const { page, channel } = creator
  const name = creatorName(page)
  const to = profilePath(page.code)
  const count = channel?.subscriberCount == null ? null : compactCount(channel.subscriberCount, languageTag)
  const region = regionKey(page.content?.country) || GLOBAL_REGION
  return (
    <li className="chc">
      <div className="chc-head">
        <Link className="chc-name" to={to}>
          <StreamImage src={channel?.avatarUrl ?? page.content?.avatarUrl} name={name} className="chc-avatar" />
          <span className="chc-words">
            <strong>
              <OfficialName name={name} official={official ? "CHANNEL" : null} />
            </strong>
            {(flag || count) && (
              <small>
                {flag && <RegionMark code={region} size={14} />}
                {count
                  ? text(`${count} người đăng ký`, `${count} subscribers`)
                  : competitionRegionName(region, languageTag)}
              </small>
            )}
          </span>
        </Link>
        {signedIn && (
          <span className="chc-follow">
            <FollowChip profile={page} compact />
          </span>
        )}
        <Link className="cp-button chc-open" to={to} aria-label={text(`Xem kênh ${name}`, `See the channel ${name}`)}>
          {text("Xem kênh", "See channel")}
        </Link>
      </div>
      <div className="chc-videos" data-count={videos.length}>
        {videos.map((video, at) => {
          const title = titleOf(video, name)
          return (
            <Tip key={video.id} label={title}>
              <Link to={watchPath(video)} aria-label={title}>
                <VideoPicture videoId={video.id} sharp={at === 0} />
                <VideoCorner video={video} />
              </Link>
            </Tip>
          )
        })}
      </div>
      <Newest video={videos[0]!} by={name} />
    </li>
  )
}

/** The title of the large video; its picture leads there too. */
function Newest({ video, by }: { video: YouTubeVideo; by: string }) {
  const facts = useVideoFacts(video)
  return (
    <div className="chc-newest">
      <h3>
        <Link to={watchPath(video)} tabIndex={-1}>
          {titleOf(video, by)}
        </Link>
      </h3>
      <MetaFacts oneLine facts={facts} />
    </div>
  )
}
