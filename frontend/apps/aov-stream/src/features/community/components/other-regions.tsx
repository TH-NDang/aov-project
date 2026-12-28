import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { RegionMark } from "../../../components/region-mark"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { officialChannelsQuery } from "../../../lib/feed-queries"
import { GLOBAL_REGION, regionFor } from "../../../lib/home-region"
import { officialRegions, regionOf } from "../../../lib/live-model"
import { OFFICIAL_PATH } from "../../../lib/people-lists"
import { useHomeRegion } from "../../../lib/use-home-region"
import { compactCount } from "../model/channel-model"
import { FeedPart } from "./feed-part"
import "./other-regions.css"

/** Lines held while the channels are read: Thailand, Taiwan, Indonesia, Japan and the global one. */
const PLACES = 5

/**
 * The official channels of the regions that are not the reader's, whose own are a row over the feed. Each opens the
 * videos of its region.
 */
export function OtherRegions() {
  const { text, languageTag } = useStreamLocale()
  const home = useHomeRegion()
  const channels = useQuery(officialChannelsQuery)
  const reading = home === undefined || channels.isPending
  const all = channels.data?.items ?? []
  const own = reading ? null : regionFor(home, officialRegions(all, home))
  // Without a region of their own the row over the feed has every region's already.
  const others = own ? all.filter((row) => regionOf(row) !== own) : []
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
                        {region === GLOBAL_REGION
                          ? text("Quốc tế", "Global")
                          : competitionRegionName(region, languageTag)}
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
