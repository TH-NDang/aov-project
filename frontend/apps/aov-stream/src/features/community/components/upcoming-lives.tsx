import { Link } from "react-router"
import type { LiveVideo } from "@aov/community-contracts"
import { LocalTime } from "@aov/ui/components/local-time"
import { calendarDaysBetween, dayMonthInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { RegionMark } from "../../../components/region-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { regionOf } from "../../../lib/live-model"
import { dayDistance, matchClock } from "../../../lib/match-time"
import { useNow } from "../../../lib/use-now"
import { liveTitle } from "../model/feed-video"
import { livePath, LivePicture } from "./live-card"
import "./upcoming-lives.css"

/**
 * The broadcasts the channels announced, by when they are due: the hour first, as in a programme. `by` names the channel
 * of each.
 */
export function UpcomingLives({ videos, by = true }: { videos: readonly LiveVideo[]; by?: boolean }) {
  const { languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const now = useNow()
  return (
    <ol className="ub">
      {videos.map((video) => {
        const at = Date.parse(video.startsAt ?? "")
        return (
          <li key={video.id ?? video.channel.id}>
            <Link className="ub-item" to={livePath(video)}>
              <span className="ub-when">
                <strong>
                  <LocalTime
                    value={video.startsAt}
                    locale={languageTag}
                    label={(zone) => matchClock(at, zone, languageTag)}
                  />
                </strong>
                <span>{dayDistance(calendarDaysBetween(now, at, timeZone), languageTag)}</span>
                <span>{dayMonthInZone(at, timeZone, languageTag)}</span>
              </span>
              <span className="ub-picture">
                <LivePicture video={video} sharp={false} />
              </span>
              <span className="ub-words">
                <strong>{liveTitle(video)}</strong>
                {by && (
                  <span>
                    <RegionMark code={regionOf(video)} size={14} />
                    {video.channel.name}
                  </span>
                )}
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}
