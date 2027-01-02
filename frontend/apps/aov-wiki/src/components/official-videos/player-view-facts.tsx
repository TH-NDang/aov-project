import { LocalTime } from "@aov/ui/components/local-time"
import { playerViewTitle } from "@aov/ui/lib/player-view"
import { playerName } from "@aov/ui/lib/player-name"
import { libraryTitle, type LibraryVideo } from "@aov/ui/lib/video-library"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { STREAM_URL } from "../../lib/stream-posts-api"
import { WikiIcon } from "../wiki-icon"
import { ChannelVersions } from "./channel-versions"
import "./player-view-facts.css"

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

/**
 * What a player's-view video shows, under the name the Wiki gives it: the match by its teams and tournament, which opens
 * on Stream as the player does, the channel's own title, and the other channels that have the same.
 */
export function PlayerViewFacts({ video, onSelect }: { video: LibraryVideo; onSelect: (id: string) => void }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const followed = video.playerMatch
  const match = followed?.match
  const player = followed && playerName(followed.playerName)
  return (
    <div className="wiki-pv">
      {followed && (
        <p className="wiki-pv-links">
          {match && (
            <a href={`${STREAM_URL}/matches/${encodeURIComponent(match.seriesId)}`}>
              {match.teams.map((team) => {
                // The Wiki is dark, so a team's logo for dark ground comes first.
                const logo = team.logoDarkUrl || team.logoUrl
                return logo && <img key={team.id} src={logo} alt="" loading="lazy" decoding="async" />
              })}
              <span>
                {match.competitionName}, <LocalTime value={match.playedAt} format={DAY} locale={locale} />
              </span>
              <WikiIcon name="chevronRight" size={14} />
            </a>
          )}
          <a href={`${STREAM_URL}/players/${encodeURIComponent(followed.playerId)}`}>
            <span>{text(`Trang của ${player}`, `${player}'s page`)}</span>
            <WikiIcon name="chevronRight" size={14} />
          </a>
        </p>
      )}
      {playerViewTitle(video, locale) && (
        <p className="wiki-pv-own" lang={video.channel.locale}>
          {libraryTitle(video)}
        </p>
      )}
      <ChannelVersions video={video} onSelect={onSelect} />
    </div>
  )
}
