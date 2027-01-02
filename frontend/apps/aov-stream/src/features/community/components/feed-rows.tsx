import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useStreamLocale } from "../../../components/stream-locale"
import { feedPicksQuery, feedVideosQuery } from "../../../lib/feed-queries"
import { channelsPathOf } from "../../../lib/people-lists"
import { FeedPart } from "./feed-part"
import { OtherRegions } from "./other-regions"
import { ShortsRow } from "./shorts-row"
import { SlideGhosts, SlidePart } from "./slide-part"
import { VideoCard } from "./video-card"
import "./feed-rows.css"
import "./feed-slides.css"

/**
 * What the feed holds beside its list, each under its name: the official channels of the other regions, right under the
 * clocks of the same regions, and the Shorts. It has a column of its own on a wide screen, so the posts never push it
 * away.
 */
export function FeedLane() {
  return (
    <div className="fr-lane">
      <OtherRegions />
      <FeedShorts beside />
    </div>
  )
}

/** The newest Shorts. `about` keeps them to one subject; `beside` is the column beside the list. */
export function FeedShorts({ about, beside }: { about?: string; beside?: boolean }) {
  const shorts = useInfiniteQuery(feedVideosQuery("SHORT", { about }))
  const newest = shorts.data?.pages[0]?.items
  if (!shorts.isPending && !newest?.length) return null
  return (
    <FeedPart name="Shorts">
      <ShortsRow shorts={newest} about={about} few={beside} />
    </FeedPart>
  )
}

/** People a row of their videos shows, one video each. */
const PEOPLE = 12

/** One video of each creator, or of each player, who put one out last, and the way to all of their channels. */
export function FeedPeople({ kind }: { kind: "PERSON" | "PLAYER" }) {
  const { text } = useStreamLocale()
  const picks = useQuery(feedPicksQuery({ kind, size: PEOPLE }))
  const videos = picks.data?.items
  if (!picks.isPending && !videos?.length) return null
  return (
    <SlidePart
      name={kind === "PLAYER" ? text("Tuyển thủ", "Players") : text("Nhà sáng tạo", "Creators")}
      more={{ to: channelsPathOf(kind), label: text("Tất cả kênh", "All channels") }}
      cards="fs-creators"
    >
      {videos ? (
        videos.map((video) => (
          <li key={video.id}>
            <VideoCard video={video} by />
          </li>
        ))
      ) : (
        <SlideGhosts />
      )}
    </SlidePart>
  )
}
