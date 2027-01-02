import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile, ProfileLink, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { channelLinkOf } from "../../../lib/channel-links"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { ours, released, restOf } from "../model/channel-activity"
import { splitShorts } from "../model/channel-model"
import { ChannelRestNote, RegionPicks } from "./channel-rest"
import { ChannelVideoCard, ShortCard, VideoRow } from "./channel-video-card"
import { ChannelViewer } from "./channel-viewer"
import "./profile-channel.css"

/** Videos a phone shows before the reader opens the channel: one wide, the rest as rows under it. */
const PHONE_VIDEOS = 4
/** Videos a wide screen shows: two rows of three. */
const WIDE_VIDEOS = 6
/** Videos shown of a channel that stopped: the most watched of its last ones. */
const OLD_VIDEOS = 3
const SHORTS = 10

/**
 * The page's YouTube channel, read as soon as the page opens: the first channel among its links. The head and the
 * overview read the same answer, and so does the channel panel.
 */
export function useProfileChannel(profile: CommunityProfile) {
  const link = channelLinkOf(profile)
  const channel = useQuery({
    queryKey: communityKeys.youtubeChannel(profile.id, link?.url ?? ""),
    queryFn: () => communityApi.youtubeChannel(profile.id, link!.url),
    enabled: !!link,
    staleTime: 5 * 60_000,
    retry: false,
  })
  return { link, channel: channel.data, pending: !!link && channel.isPending }
}

/** A page without pictures of its own borrows its channel's: the channel's picture and its banner. */
export function withChannelPictures(profile: CommunityProfile, channel: YouTubeChannel | undefined): CommunityProfile {
  const content = profile.content!
  if (!channel || (content.avatarUrl && content.coverUrl)) return profile
  return {
    ...profile,
    content: {
      ...content,
      avatarUrl: content.avatarUrl || channel.avatarUrl,
      coverUrl: content.coverUrl || channel.bannerUrl,
    },
  }
}

/**
 * The channel's newest videos on the page itself, so a reader sees what the page makes without opening anything: a
 * stream that is on first, then the newest uploads, then the shorts in a row that swipes. Videos about another game are
 * left to the channel panel, where a video plays and everything older is. A channel that rests says so, and is followed
 * by others of its region; once it has stopped, its most watched videos stand for the newest. A channel that could not
 * be read leaves no section; its link stays in the head.
 */
export function ProfileChannel({
  profile,
  link,
  channel,
  pending,
}: {
  profile: CommunityProfile
  link: ProfileLink
  channel: YouTubeChannel | undefined
  pending: boolean
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [open, setOpen] = useState(false)
  const [startWith, setStartWith] = useState<YouTubeVideo | null>(null)
  const play = (video: YouTubeVideo | null) => {
    setStartWith(video)
    setOpen(true)
  }
  const rest = restOf(channel)
  const stopped = rest?.state === "stopped"
  const { videos, shorts } = splitShorts(
    ours(released(channel?.videos ?? [])).sort(
      stopped
        ? (a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0)
        : (a, b) => Number(b.broadcast === "LIVE") - Number(a.broadcast === "LIVE"),
    ),
  )
  if (!pending && !rest && !videos.length && !shorts.length) return null
  const shown = videos.slice(0, stopped ? OLD_VIDEOS : compact ? PHONE_VIDEOS : WIDE_VIDEOS)
  const [lead, ...rows] = shown
  return (
    <section className="pf-yt" aria-labelledby="profile-youtube">
      <div className="tn-heading" data-flush="">
        <h2 id="profile-youtube">{text("Video trên YouTube", "On YouTube")}</h2>
        <button type="button" aria-haspopup="dialog" onClick={() => play(null)}>
          {text("Xem kênh", "See the channel")}
          <StreamIcon name="arrow" size={15} />
        </button>
      </div>
      {rest && <ChannelRestNote profile={profile} activity={rest} />}
      {stopped && shown.length > 0 && <h3 className="pf-yt-name">{text("Được xem nhiều nhất", "Most watched")}</h3>}
      {pending ? (
        <div className="pf-yt-ghost" role="status" aria-label={text("Đang tải video", "Loading videos")}>
          <span data-lead="" />
          <span />
          <span />
        </div>
      ) : !shown.length ? null : compact ? (
        <div className="pf-yt-list">
          {lead && <ChannelVideoCard video={lead} playing={false} onPlay={play} />}
          {rows.length > 0 && (
            <ul className="pf-yt-rows">
              {rows.map((video) => (
                <li key={video.id}>
                  <VideoRow video={video} onPlay={play} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="pf-yt-grid">
          {shown.map((video) => (
            <ChannelVideoCard key={video.id} video={video} playing={false} onPlay={play} />
          ))}
        </div>
      )}
      {shorts.length > 0 && (
        <div className="pf-yt-shorts">
          <h3 className="pf-yt-name">Shorts</h3>
          <div className="pf-yt-shorts-row">
            {shorts.slice(0, SHORTS).map((short) => (
              <ShortCard key={short.id} video={short} playing={false} onPlay={play} />
            ))}
          </div>
        </div>
      )}
      {rest && <RegionPicks profile={profile} />}
      <ChannelViewer pageId={profile.id} link={link} open={open} onOpenChange={setOpen} startWith={startWith} />
    </section>
  )
}
