import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile, ProfileLink, YouTubeChannel, YouTubeVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { isYouTubeChannel, splitShorts } from "../model/channel-model"
import { ChannelVideoCard, ShortCard, VideoCorner, VideoPicture, useVideoFacts } from "./channel-video-card"
import { ChannelViewer } from "./channel-viewer"
import "./profile-channel.css"

/** Videos a phone shows before the reader opens the channel: one wide, the rest as rows under it. */
const PHONE_VIDEOS = 4
/** Videos a wide screen shows: two rows of three. */
const WIDE_VIDEOS = 6
const SHORTS = 10

/**
 * The page's YouTube channel, read as soon as the page opens: the first channel among its links. The head and the
 * overview read the same answer, and so does the channel panel.
 */
export function useProfileChannel(profile: CommunityProfile) {
  const link = profile.content?.links.find((entry) => isYouTubeChannel(entry.url)) ?? null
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
 * stream that is on first, then the newest uploads, then the shorts in a row that swipes. A video plays in the channel
 * panel, which also holds everything older. A channel that could not be read leaves no section; its link stays in the
 * head.
 */
export function ProfileChannel({
  pageId,
  link,
  channel,
  pending,
}: {
  pageId: string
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
  const { videos, shorts } = splitShorts(
    (channel?.videos ?? [])
      .filter((video) => video.broadcast !== "UPCOMING")
      .sort((a, b) => Number(b.broadcast === "LIVE") - Number(a.broadcast === "LIVE")),
  )
  if (!pending && !videos.length && !shorts.length) return null
  const shown = videos.slice(0, compact ? PHONE_VIDEOS : WIDE_VIDEOS)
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
      {pending ? (
        <div className="pf-yt-ghost" role="status" aria-label={text("Đang tải video", "Loading videos")}>
          <span data-lead="" />
          <span />
          <span />
        </div>
      ) : compact ? (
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
          <h3>Shorts</h3>
          <div className="pf-yt-shorts-row">
            {shorts.slice(0, SHORTS).map((short) => (
              <ShortCard key={short.id} video={short} playing={false} onPlay={play} />
            ))}
          </div>
        </div>
      )}
      <ChannelViewer pageId={pageId} link={link} open={open} onOpenChange={setOpen} startWith={startWith} />
    </section>
  )
}

/** A video as a row: its picture on the left, title and facts beside it. */
function VideoRow({ video, onPlay }: { video: YouTubeVideo; onPlay: (video: YouTubeVideo) => void }) {
  const { text } = useStreamLocale()
  const facts = useVideoFacts(video)
  return (
    <button
      type="button"
      className="pf-yt-row"
      aria-label={text(`Phát video: ${video.title}`, `Play video: ${video.title}`)}
      onClick={() => onPlay(video)}
    >
      <span className="pf-yt-row-picture">
        <VideoPicture videoId={video.id} sharp={false} />
        <VideoCorner video={video} />
      </span>
      <span className="pf-yt-row-text">
        <span className="pf-yt-row-title">{video.title}</span>
        <MetaFacts className="pf-yt-row-meta" facts={facts} />
      </span>
    </button>
  )
}
