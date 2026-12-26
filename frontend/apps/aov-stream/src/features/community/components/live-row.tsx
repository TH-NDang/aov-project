import { useQuery } from "@tanstack/react-query"
import { SlideRow } from "../../../components/slide-row"
import { useStreamLocale } from "../../../components/stream-locale"
import { liveNowQuery } from "../../../lib/feed-queries"
import { homeFirst } from "../../../lib/live-model"
import { LIVE_PATH } from "../../../lib/people-lists"
import { useHomeRegion } from "../../../lib/use-home-region"
import { FeedPart } from "./feed-part"
import { LiveCard } from "./live-card"
import "./feed-slides.css"

/** Broadcasts the row holds; the page behind "See more" has them all. */
const MOST = 12

/** What the site's channels broadcast now, the reader's region first; nothing while nobody is on. */
export function LiveRow() {
  const { text } = useStreamLocale()
  const home = useHomeRegion()
  const live = homeFirst(useQuery(liveNowQuery).data?.live ?? [], home)
  if (!live.length) return null
  const name = text("Đang trực tiếp", "Live now")
  return (
    <FeedPart name={name} more={{ to: LIVE_PATH, label: text("Xem thêm", "See more") }}>
      <SlideRow label={name} className="fs-live">
        {live.slice(0, MOST).map((video) => (
          <li key={video.id ?? video.channel.id}>
            <LiveCard video={video} />
          </li>
        ))}
      </SlideRow>
    </FeedPart>
  )
}
