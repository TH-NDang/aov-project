import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import type { FeedVideo } from "@aov/community-contracts"
import { RegionMark } from "../../../components/region-mark"
import { SlideRow } from "../../../components/slide-row"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { officialChannelsQuery, officialVideosQuery } from "../../../lib/feed-queries"
import { regionFor } from "../../../lib/home-region"
import { officialRegions } from "../../../lib/live-model"
import { OFFICIAL_PATH } from "../../../lib/people-lists"
import { useHomeRegion } from "../../../lib/use-home-region"
import { FeedPart } from "./feed-part"
import { VideoCard } from "./video-card"
import "./feed-slides.css"

/** Videos the row holds; the page behind "See more" goes on. */
const MOST = 12
const PLACES = 4

/** The newest videos of the official channels of the reader's region; every region's where it has none of its own. */
export function useOfficialRow() {
  const home = useHomeRegion()
  const channels = useQuery(officialChannelsQuery)
  const known = home !== undefined && !channels.isPending
  const region = known ? regionFor(home, officialRegions(channels.data?.items ?? [], home)) : null
  const videos = useInfiniteQuery({ ...officialVideosQuery("VIDEO", { region }), enabled: known })
  return { region, videos: videos.data?.pages[0]?.items.slice(0, MOST), reading: !known || videos.isPending }
}

/** The official channels of the reader's region as a row that slides, under the broadcasts of the feed. */
export function OfficialRow({ region, videos }: { region: string | null; videos: readonly FeedVideo[] | undefined }) {
  const { text, languageTag } = useStreamLocale()
  if (videos?.length === 0) return null
  const name = text("Kênh chính thức", "Official channels")
  const several = new Set(videos?.map(({ channel }) => channel.id)).size > 1
  return (
    <FeedPart
      name={name}
      mark={region && <RegionMark code={region} size={20} />}
      note={region && competitionRegionName(region, languageTag)}
      more={{ to: OFFICIAL_PATH, label: text("Xem thêm", "See more") }}
    >
      <SlideRow label={name} className="fs-official">
        {videos
          ? videos.map((video) => (
              <li key={video.id}>
                <VideoCard video={video} by={several} />
              </li>
            ))
          : Array.from({ length: PLACES }, (_, at) => (
              <li key={at} aria-hidden="true">
                <span className="hub-skeleton fs-ghost" />
              </li>
            ))}
      </SlideRow>
    </FeedPart>
  )
}
