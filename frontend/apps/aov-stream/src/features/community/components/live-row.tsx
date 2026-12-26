import { useQuery } from "@tanstack/react-query"
import { useStreamLocale } from "../../../components/stream-locale"
import { liveNowQuery } from "../../../lib/feed-queries"
import { homeFirst } from "../../../lib/live-model"
import { LIVE_PATH } from "../../../lib/people-lists"
import { useHomeRegion } from "../../../lib/use-home-region"
import { LiveCard } from "./live-card"
import { SlidePart } from "./slide-part"
import "./feed-slides.css"

/** Broadcasts the row holds; the page behind "See more" has them all. */
const MOST = 12

/** What the site's channels broadcast now, the reader's region first; nothing while nobody is on. */
export function LiveRow() {
  const { text } = useStreamLocale()
  const home = useHomeRegion()
  const live = homeFirst(useQuery(liveNowQuery).data?.live ?? [], home)
  if (!live.length) return null
  return (
    <SlidePart
      name={text("Đang trực tiếp", "Live now")}
      more={{ to: LIVE_PATH, label: text("Xem thêm", "See more") }}
      cards="fs-live"
    >
      {live.slice(0, MOST).map((video) => (
        <li key={video.id ?? video.channel.id}>
          <LiveCard video={video} />
        </li>
      ))}
    </SlidePart>
  )
}
