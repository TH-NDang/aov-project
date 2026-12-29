import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { OfficialChannel } from "@aov/community-contracts"
import { RegionMark } from "../../../components/region-mark"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { officialChannelsQuery } from "../../../lib/feed-queries"
import { regionFor } from "../../../lib/home-region"
import { officialRegions, regionOf } from "../../../lib/live-model"
import { OFFICIAL_PATH } from "../../../lib/people-lists"
import { profilePath } from "../../../lib/seo/page-meta"
import { useHomeRegion } from "../../../lib/use-home-region"
import { compactCount } from "../model/channel-model"
import { MAIN_REGIONS } from "../model/region-clocks"
import { FeedPart } from "./feed-part"
import { VideoLine } from "./video-line"
import "./other-regions.css"

/** Channels held while they are read: one for each main region but the reader's. */
const PLACES = MAIN_REGIONS.length - 1

/**
 * The official channels of the main regions that are not the reader's, whose own are a row over the feed. They come in
 * the order of the clocks they stand under, each with the way to its page and the newest video it put out. The page of
 * the official channels has the smaller regions and the global channel too.
 */
export function OtherRegions() {
  const { text } = useStreamLocale()
  const home = useHomeRegion()
  const channels = useQuery(officialChannelsQuery)
  const reading = home === undefined || channels.isPending
  const all = channels.data?.items ?? []
  const own = reading ? null : regionFor(home, officialRegions(all, home))
  // Without a region of their own the row over the feed has every region's already.
  const others = own
    ? MAIN_REGIONS.filter((region) => region !== own).flatMap((region) => all.filter((row) => regionOf(row) === region))
    : []
  if (!reading && !others.length) return null
  return (
    <FeedPart
      name={text("Kênh khu vực khác", "Other regions")}
      more={{ to: OFFICIAL_PATH, label: text("Xem thêm", "See more") }}
    >
      <ul className="or-channels">
        {reading
          ? Array.from({ length: PLACES }, (_, at) => (
              <li key={at} className="hub-skeleton or-ghost" aria-hidden="true" />
            ))
          : others.map((row) => <Channel key={row.channel.id} row={row} />)}
      </ul>
    </FeedPart>
  )
}

function Channel({ row }: { row: OfficialChannel }) {
  const { text, languageTag } = useStreamLocale()
  const { name, avatarUrl, pageCode } = row.channel
  const region = regionOf(row)
  const count = row.subscribers === null ? null : compactCount(row.subscribers, languageTag)
  const page = pageCode ? profilePath(pageCode) : `${OFFICIAL_PATH}?region=${encodeURIComponent(region)}`
  return (
    <li className="or-channel">
      <div className="or-head">
        <Link className="or-name" to={page}>
          <StreamImage src={avatarUrl} name={name} className="or-avatar" />
          <span className="or-words">
            <strong>{name}</strong>
            <small>
              <RegionMark code={region} size={14} />
              {count
                ? text(`${count} người đăng ký`, `${count} subscribers`)
                : competitionRegionName(region, languageTag)}
            </small>
          </span>
        </Link>
        <Link className="cp-button or-open" to={page} aria-label={text(`Xem kênh ${name}`, `See the channel ${name}`)}>
          {text("Xem kênh", "See channel")}
        </Link>
      </div>
      {row.newest && <VideoLine video={row.newest} by={false} />}
    </li>
  )
}
