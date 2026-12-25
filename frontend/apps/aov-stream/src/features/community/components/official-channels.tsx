import { Link } from "react-router"
import type { YouTubeVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { regionKey, regionName, roughAgo } from "../../../components/community-ui"
import { RegionMark } from "../../../components/region-mark"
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
import "./official-channels.css"

export type OfficialChannel = { creator: Creator; video: YouTubeVideo; lead: boolean }

/** The official channels: those of the reader's region large, with their newest video; the others as a line each. */
export function OfficialChannels({ channels }: { channels: OfficialChannel[] }) {
  const { text } = useStreamLocale()
  const lead = channels.filter((channel) => channel.lead)
  const others = channels.filter((channel) => !channel.lead)
  return (
    <section className="oc" aria-labelledby="oc-title">
      <h2 id="oc-title">{text("Kênh chính thức", "Official channels")}</h2>
      {lead.length > 0 && (
        <ul className="oc-lead">
          {lead.map((channel) => (
            <LeadChannel key={channel.creator.page.id} channel={channel} />
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <ul className="oc-others">
          {others.map((channel) => (
            <OtherChannel key={channel.creator.page.id} channel={channel} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** The way to the watch page of a channel's newest video. */
const watchPath = (video: YouTubeVideo) => videoPath({ id: video.id, form: video.shortForm ? "SHORT" : "VIDEO" })

function Subscribers({ creator }: { creator: Creator }) {
  const { text, languageTag } = useStreamLocale()
  const count = creator.channel?.subscriberCount
  if (count == null) return null
  const shown = compactCount(count, languageTag)
  return <small>{text(`${shown} người đăng ký`, `${shown} subscribers`)}</small>
}

function LeadChannel({ channel: { creator, video } }: { channel: OfficialChannel }) {
  const { text, languageTag } = useStreamLocale()
  const signedIn = useCommunitySession().status === "authenticated"
  const { page, channel } = creator
  const name = creatorName(page)
  const to = watchPath(video)
  return (
    <li className="oc-card">
      <Link className="oc-head" to={`/pages/${page.code}`}>
        <StreamImage src={channel?.avatarUrl ?? page.content?.avatarUrl} name={name} className="oc-avatar" />
        <span className="oc-words">
          <strong>{name}</strong>
          <Subscribers creator={creator} />
        </span>
      </Link>
      {signedIn && <FollowChip profile={page} compact />}
      <Link className="oc-picture" to={to} tabIndex={-1} aria-hidden="true">
        <VideoPicture videoId={video.id} sharp />
        <VideoCorner video={video} />
      </Link>
      <div className="oc-video">
        <h3>
          <Link to={to}>{video.title}</Link>
        </h3>
        <MetaFacts
          oneLine
          facts={[
            {
              key: "when",
              icon: <StreamIcon name="clock" size={13} />,
              value: roughAgo(video.publishedAt, Date.now(), languageTag),
            },
            video.viewCount != null && {
              key: "views",
              icon: <StreamIcon name="eye" size={13} />,
              label: text("Lượt xem", "Views"),
              value: compactCount(video.viewCount, languageTag),
            },
          ]}
        />
      </div>
    </li>
  )
}

function OtherChannel({ channel: { creator, video } }: { channel: OfficialChannel }) {
  const { text, languageTag } = useStreamLocale()
  const { page, channel } = creator
  const name = creatorName(page)
  const ago = roughAgo(video.publishedAt, Date.now(), languageTag)
  const region = regionName(page.content?.country, languageTag) ?? text("Quốc tế", "Global")
  return (
    <li>
      <Link className="oc-line" to={`/pages/${page.code}`}>
        <StreamImage src={channel?.avatarUrl ?? page.content?.avatarUrl} name={name} className="oc-avatar" />
        <span className="oc-words">
          <strong>{name}</strong>
          <span className="oc-region">
            <RegionMark code={regionKey(page.content?.country) || "GLOBAL"} size={14} />
            {region}
          </span>
          <Subscribers creator={creator} />
          <small>{text(`Video mới ${ago}`, `New video ${ago}`)}</small>
        </span>
      </Link>
    </li>
  )
}
