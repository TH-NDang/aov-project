import { useInfiniteQuery } from "@tanstack/react-query"
import { useStreamLocale } from "../../../components/stream-locale"
import { feedVideosQuery } from "../../../lib/feed-queries"
import { CHANNELS_PATH } from "../../../lib/people-lists"
import { creatorsNewest } from "../model/feed-order"
import { FeedPart } from "./feed-part"
import { FeedTopics } from "./feed-topics"
import { OtherRegions } from "./other-regions"
import { ShortsRow } from "./shorts-row"
import { SlideGhosts, SlidePart } from "./slide-part"
import { VideoCard } from "./video-card"
import "./feed-rows.css"
import "./feed-slides.css"

/**
 * What the feed holds beside its list, each under its name: the Shorts, what several voices talk about and the official
 * channels of the other regions. It has a column of its own on a wide screen, so the posts never push it away.
 */
export function FeedLane() {
  return (
    <div className="fr-lane">
      <FeedShorts beside />
      <FeedTopics />
      <OtherRegions />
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

/** The newest video of the creators who put one out last, and the way to every channel. */
export function FeedCreators() {
  const { text } = useStreamLocale()
  const videos = useInfiniteQuery(feedVideosQuery("VIDEO", { official: false }))
  const newest = videos.data?.pages[0]?.items
  if (!videos.isPending && !newest?.length) return null
  return (
    <SlidePart
      name={text("Nhà sáng tạo", "Creators")}
      more={{ to: CHANNELS_PATH, label: text("Tất cả kênh", "All channels") }}
      cards="fs-creators"
    >
      {newest ? (
        creatorsNewest(newest).map((video) => (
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
