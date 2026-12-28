import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { RegionMark } from "../../../components/region-mark"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { officialChannelsQuery } from "../../../lib/feed-queries"
import { regionFor } from "../../../lib/home-region"
import { officialRegions, regionOf } from "../../../lib/live-model"
import { OFFICIAL_PATH } from "../../../lib/people-lists"
import { useHomeRegion } from "../../../lib/use-home-region"
import { compactCount } from "../model/channel-model"
import { MAIN_REGIONS } from "../model/region-clocks"
import { FeedPart } from "./feed-part"
import "./other-regions.css"

/** Lines held while the channels are read: one for each main region but the reader's. */
const PLACES = MAIN_REGIONS.length - 1

/**
 * The official channels of the main regions that are not the reader's, whose own are a row over the feed. They come in
 * the order of the clocks they stand under, and each opens the videos of its region. The page of the official channels
 * has the smaller regions and the global channel too.
 */
export function OtherRegions() {
  const { text, languageTag } = useStreamLocale()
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
    <FeedPart name={text("Kênh khu vực khác", "Other regions")}>
      <ul className="or-channels">
        {reading
          ? Array.from({ length: PLACES }, (_, at) => (
              <li key={at} className="hub-skeleton or-ghost" aria-hidden="true" />
            ))
          : others.map((row) => {
              const { id, name, avatarUrl } = row.channel
              const region = regionOf(row)
              const count = row.subscribers === null ? null : compactCount(row.subscribers, languageTag)
              return (
                <li key={id}>
                  <Link className="or-channel" to={`${OFFICIAL_PATH}?region=${encodeURIComponent(region)}`}>
                    <StreamImage src={avatarUrl} name={name} className="or-avatar" />
                    <span className="or-words">
                      <strong>{name}</strong>
                      <small>
                        <RegionMark code={region} size={14} />
                        {competitionRegionName(region, languageTag)}
                        {count && <span>{text(`${count} người đăng ký`, `${count} subscribers`)}</span>}
                      </small>
                    </span>
                  </Link>
                </li>
              )
            })}
      </ul>
    </FeedPart>
  )
}
