import { Link } from "react-router"
import type { YouTubeVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { regionKey, roughAgo } from "../../../components/community-ui"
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
import { creatorName, type ChannelOrder, type ListedChannel } from "../model/creator-model"
import { feedVideoTitle, liveTitle } from "../model/feed-video"
import { useVideoFacts, VideoCorner, VideoPicture } from "./channel-video-card"
import { FollowChip } from "./follow-chip"
import type { Creator } from "./use-creators"
import "./channel-card.css"

const titleOf = ({ title, broadcast }: YouTubeVideo, name: string) =>
  (broadcast === "LIVE" ? liveTitle : feedVideoTitle)({ title, channel: { name } })
const watchPath = (video: YouTubeVideo) => videoPath({ id: video.id, form: video.shortForm ? "SHORT" : "VIDEO" })

/**
 * A channel of the list: who it is with the flag of its region and the way to its page, over three of its videos, the
 * first of them large with its title. Under the name stands what the `order` of the list goes by. A phone has the
 * videos as small pictures in a row, so that the list stays short.
 */
export function ChannelCard({ channel: listed, order }: { channel: ListedChannel<Creator>; order: ChannelOrder }) {
  const { text, languageTag } = useStreamLocale()
  const signedIn = useCommunitySession().status === "authenticated"
  const { official, videos } = listed
  const { page, channel } = listed.creator
  const name = creatorName(page)
  const to = profilePath(page.code)
  const count = channel?.subscriberCount == null ? null : compactCount(channel.subscriberCount, languageTag)
  const region = regionKey(page.content?.country) || (official ? GLOBAL_REGION : null)
  return (
    <li className="chc">
      <div className="chc-head">
        <Link className="chc-name" to={to}>
          <StreamImage src={channel?.avatarUrl ?? page.content?.avatarUrl} name={name} className="chc-avatar" />
          <span className="chc-words">
            <strong>
              <OfficialName
                name={name}
                official={official ? "CHANNEL" : null}
                tail={region && <RegionFlag code={region} />}
              />
            </strong>
            <MetaFacts
              className="chc-facts"
              facts={[
                page.kind === "PLAYER" && { key: "kind", value: text("Tuyển thủ", "Player") },
                count && { key: "count", value: text(`${count} người đăng ký`, `${count} subscribers`) },
              ]}
            />
            <Figure channel={listed} order={order} />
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
      <Lead video={videos[0]!} by={name} />
    </li>
  )
}

export function RegionFlag({ code }: { code: string }) {
  const name = competitionRegionName(code, useStreamLocale().languageTag)
  return (
    <Tip label={name} cut>
      <span className="chc-flag" role="img" aria-label={name}>
        <RegionMark code={code} size={16} />
      </span>
    </Tip>
  )
}

/** What the list is ordered by, in words; when a channel last posted where it has no number to show. */
function Figure({ channel, order }: { channel: ListedChannel<Creator>; order: ChannelOrder }) {
  const { text, languageTag } = useStreamLocale()
  const views = compactCount(order === "hot" ? channel.weekViews : channel.usualViews, languageTag)
  if (order === "hot" && channel.weekViews)
    return <small className="chc-figure">{text(`${views} lượt xem 7 ngày qua`, `${views} views in 7 days`)}</small>
  if (order === "trusted")
    return <small className="chc-figure">{text(`${views} lượt xem/video`, `${views} views/video`)}</small>
  const ago = roughAgo(channel.latestAt, Date.now(), languageTag)
  return (
    <small className="chc-figure">
      {channel.live ? text("Đang phát trực tiếp", "Live now") : text(`Đăng ${ago}`, `Posted ${ago}`)}
    </small>
  )
}

/** The title of the large video; its picture leads there too. */
function Lead({ video, by }: { video: YouTubeVideo; by: string }) {
  const facts = useVideoFacts(video)
  return (
    <div className="chc-lead">
      <h3>
        <Link to={watchPath(video)} tabIndex={-1}>
          {titleOf(video, by)}
        </Link>
      </h3>
      <MetaFacts oneLine facts={facts} />
    </div>
  )
}
