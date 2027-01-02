import type { CommunityProfile } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { MoreRows } from "../../../components/more-rows"
import { useStreamLocale } from "../../../components/stream-locale"
import { shortsLead } from "../model/channel-model"
import { ChannelRestNote, RegionPicks } from "./channel-rest"
import { FeedPart } from "./feed-part"
import { LiveSpotlight } from "./live-spotlight"
import { OfficialLead, OfficialLeadGhost } from "./official-lead"
import type { ProfileTab } from "./profile-overview"
import { ShortTile } from "./shorts-row"
import { SlideGhosts, SlidePart } from "./slide-part"
import { UpcomingLives } from "./upcoming-lives"
import type { ChannelPage } from "./use-channel-page"
import { VideoCard } from "./video-card"
import { GridGhost, ShortsGrid, VideoGrid } from "./video-grid"
import "./channel-overview.css"

/** The newest videos: one large with lines beside it, fewer of them on a phone, where they stand under it. */
const LEAD = 6
const PHONE_LEAD = 4
/** Shorts and recordings a row holds; the tab behind "See all" goes on. */
const SHORTS = 16
const REPLAYS = 12
const UPCOMING = 4

/** The tabs of the channel's lists. */
export type ChannelTab = Extract<ProfileTab, "videos" | "shorts" | "replays">

/**
 * A channel at a glance: what it broadcasts now and next, its newest videos, its Shorts and its recent broadcasts, each
 * with the way to all of them. The newest uploads together are mostly Shorts, so every kind has a part of its own; the
 * Shorts of a channel that hardly makes anything else come before its videos. One that rests says so first and ends with
 * others of its region.
 */
export function ChannelOverview({
  profile,
  page: { rest, live, upcoming, asking, lists },
  open,
}: {
  profile: CommunityProfile
  page: ChannelPage
  open: (tab: ProfileTab) => void
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const lead = compact ? PHONE_LEAD : LEAD
  const all = (tab: ChannelTab) => ({ label: text("Xem tất cả", "See all"), onOpen: () => open(tab) })
  const over = lists.LIVE.items.filter((video) => video.broadcast !== "LIVE")
  // Which part comes first is known once both are read; until then the videos keep the place of the first.
  const reading = asking || lists.VIDEO.reading || lists.SHORT.reading
  const shortsFirst = !reading && shortsLead(lists.VIDEO.items, lists.SHORT.items)
  const videos = (reading || lists.VIDEO.items.length > 0) && (
    <FeedPart
      key="videos"
      className="ch-part"
      name={shortsFirst ? "Video" : text("Video mới", "New videos")}
      more={all("videos")}
    >
      {reading ? (
        <OfficialLeadGhost lines={lead - 1} label={text("Đang tải video", "Loading videos")} />
      ) : (
        <OfficialLead videos={lists.VIDEO.items.slice(0, lead)} by={false} />
      )}
    </FeedPart>
  )
  const shorts = (reading || lists.SHORT.items.length > 0) && (
    <SlidePart key="shorts" className="ch-part" name="Shorts" more={all("shorts")} cards="ch-shorts">
      {reading ? (
        <SlideGhosts count={8} />
      ) : (
        lists.SHORT.items.slice(0, SHORTS).map((video) => (
          <li key={video.id}>
            <ShortTile video={video} list={{ channel: profile.code }} />
          </li>
        ))
      )}
    </SlidePart>
  )
  return (
    <>
      {rest && <ChannelRestNote profile={profile} activity={rest} />}
      {live.map((video) => (
        <LiveSpotlight key={video.id} video={video} by={false} />
      ))}
      {upcoming.length > 0 && (
        <FeedPart className="ch-part" name={text("Sắp phát", "Coming up")}>
          <UpcomingLives videos={upcoming.slice(0, UPCOMING)} by={false} />
        </FeedPart>
      )}
      {shortsFirst ? [shorts, videos] : [videos, shorts]}
      {over.length > 0 && (
        <SlidePart className="ch-part" name={text("Xem lại", "Replays")} more={all("replays")} cards="ch-replays">
          {over.slice(0, REPLAYS).map((video) => (
            <li key={video.id}>
              <VideoCard video={video} />
            </li>
          ))}
        </SlidePart>
      )}
      {rest && <RegionPicks profile={profile} />}
    </>
  )
}

/** Everything of one kind the channel put out, the newest first, going on as the reader comes to its end. */
export function ChannelUploads({
  profile,
  page,
  tab,
}: {
  profile: CommunityProfile
  page: ChannelPage
  tab: ChannelTab
}) {
  const { text } = useStreamLocale()
  const list = page.lists[tab === "videos" ? "VIDEO" : tab === "shorts" ? "SHORT" : "LIVE"]
  const tall = tab === "shorts"
  if (list.reading) return <GridGhost tall={tall} label={text("Đang tải video", "Loading videos")} />
  return (
    <div className="ch-uploads">
      {tall ? <ShortsGrid shorts={list.items} list={{ channel: profile.code }} /> : <VideoGrid videos={list.items} />}
      <InfiniteScroll
        query={list.more}
        placeholder={<MoreRows count={1} height={200} />}
        label={text("Đang tải thêm", "Loading more")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </div>
  )
}
