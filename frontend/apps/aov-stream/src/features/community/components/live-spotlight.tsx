import { Link } from "react-router"
import type { LiveVideo } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionRegionName } from "../../../lib/competition-filters"
import { regionOf } from "../../../lib/live-model"
import { liveTitle } from "../model/feed-video"
import { LiveMark, livePath, LivePicture } from "./live-card"
import { useBroadcastFacts } from "./use-broadcast-facts"
import "./live-spotlight.css"

/**
 * A broadcast that is on, large: its picture beside what it is, or over it on a phone. `by` says whose it is, which the
 * page of its channel does not need.
 */
export function LiveSpotlight({ video, by = true }: { video: LiveVideo; by?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const facts = useBroadcastFacts({ startsAt: video.startsAt, viewers: null })
  const { name, avatarUrl } = video.channel
  const region = regionOf(video)
  return (
    <Link className="ls" to={livePath(video)}>
      <span className="ls-picture">
        <LivePicture video={video} />
        <LiveMark viewers={video.viewers} large />
        <span className="ls-play" aria-hidden="true">
          <StreamIcon name="play" size={26} />
        </span>
      </span>
      <span className="ls-words">
        {by && (
          <span className="ls-by">
            <StreamImage src={avatarUrl} name={name} className="ls-avatar" />
            <span>
              <strong>{name}</strong>
              <small>
                <RegionMark code={region} size={14} />
                {competitionRegionName(region, languageTag)}
              </small>
            </span>
          </span>
        )}
        <strong className="ls-title">{liveTitle(video)}</strong>
        <MetaFacts className="ls-facts" facts={facts} />
        <span className="cp-button cp-primary ls-watch">
          <StreamIcon name="play" size={15} />
          {text("Xem trực tiếp", "Watch live")}
        </span>
      </span>
    </Link>
  )
}
