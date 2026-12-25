import { useInfiniteQuery } from "@tanstack/react-query"
import { useStreamLocale } from "../../../components/stream-locale"
import { feedVideosQuery } from "../../../lib/feed-queries"
import { CHANNELS_PATH } from "../../../lib/people-lists"
import { creatorsNewest } from "../model/feed-order"
import { FeedPart } from "./feed-part"
import { FeedTopics } from "./feed-topics"
import { ShortsRow } from "./shorts-row"
import { VideoLine } from "./video-line"
import "./feed-rows.css"

/**
 * What the feed holds beside its list, each under its name: the Shorts, the creators' newest videos and what several
 * voices talk about. It has a column of its own on a wide screen, so the posts never push it away.
 */
export function FeedLane() {
  return (
    <div className="fr-lane">
      <FeedShorts beside />
      <FeedCreators />
      <FeedTopics />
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

/** The newest video of the creators who put one out last. */
export function FeedCreators() {
  const { text } = useStreamLocale()
  const videos = useInfiniteQuery(feedVideosQuery("VIDEO", { official: false })).data?.pages[0]?.items
  if (!videos?.length) return null
  return (
    <FeedPart
      name={text("Nhà sáng tạo vừa đăng", "New from creators")}
      more={{ to: CHANNELS_PATH, label: text("Tất cả kênh", "All channels") }}
    >
      <div className="fr-creators">
        {creatorsNewest(videos).map((video) => (
          <VideoLine key={video.id} video={video} />
        ))}
      </div>
    </FeedPart>
  )
}
