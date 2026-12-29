import { useQuery } from "@tanstack/react-query"
import type { FeedVideo, LiveVideo } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { liveNowQuery } from "../../../lib/feed-queries"
import { liveRow } from "../../../lib/live-model"
import { LIVE_PATH } from "../../../lib/people-lists"
import { useHomeRegion } from "../../../lib/use-home-region"
import { useWatchedVideos } from "../../../lib/use-watched-videos"
import { EndedCard, LiveCard } from "./live-card"
import { SlideGhosts, SlidePart } from "./slide-part"
import "./feed-slides.css"

/** What the row holds; `reading` until the service has answered. */
export function useLiveRow() {
  const home = useHomeRegion()
  const watched = useWatchedVideos()
  const now = useQuery(liveNowQuery)
  return { ...(now.data ? liveRow(now.data, home, watched) : { live: [], ended: [] }), reading: now.isPending }
}

/**
 * What the site's channels broadcast now, the reader's region first; while few are on it goes on with what ended
 * lately and the reader has not seen. Nothing where there is neither; `reading` holds the row's place until then.
 */
export function LiveRow({
  live,
  ended,
  reading,
}: {
  live: readonly LiveVideo[]
  ended: readonly FeedVideo[]
  reading: boolean
}) {
  const { text } = useStreamLocale()
  if (!reading && !live.length && !ended.length) return null
  return (
    <SlidePart
      name={reading || live.length ? text("Đang trực tiếp", "Live now") : text("Vừa phát xong", "Just ended")}
      more={{ to: LIVE_PATH, label: text("Xem thêm", "See more") }}
      cards="fs-live"
    >
      {reading && <SlideGhosts count={3} />}
      {live.map((video) => (
        <li key={video.id ?? video.channel.id}>
          <LiveCard video={video} />
        </li>
      ))}
      {ended.map((video) => (
        <li key={video.id}>
          <EndedCard video={video} />
        </li>
      ))}
    </SlidePart>
  )
}
