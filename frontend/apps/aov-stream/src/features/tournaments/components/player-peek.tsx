import { useQuery } from "@tanstack/react-query"
import type { CompetitionView, RosterMembershipContent } from "@aov/community-contracts"
import { CaptainBadge } from "../../../components/captain-badge"
import { regionName } from "../../../components/community-ui"
import { PlayerMark } from "../../../components/player-mark"
import { RegionMark } from "../../../components/region-mark"
import { StreamImage } from "../../../components/stream-image"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { playerGames } from "../../../lib/player-games"
import { lineupsQuery, statisticsQuery } from "../../../lib/tournament-api"
import { LANE_NAMES } from "../../../lib/tournament-model"
import { GlanceMore } from "./glance-more"
import { HeroPortrait } from "./hero-portrait"
import { PlayerHonours } from "./peek-honours"
import "./player-peek.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { Tip } from "../../../components/stream-tip"

/** A player's games at a competition, once published: how many and how many won, MVPs, the heroes played most. */
function PlayerGames({ view, playerId }: { view: CompetitionView; playerId: string }) {
  const { text, languageTag } = useStreamLocale()
  const lineups = useQuery(lineupsQuery(view.id))
  if (!lineups.data) return lineups.isPending ? <i className="tn-player-peek-wait" aria-hidden="true" /> : null
  const { played, won, mvps, most } = playerGames(lineups.data, playerId)
  if (!played) return null
  const number = (count: number) => count.toLocaleString(languageTag)
  return (
    <div className="tn-player-peek-games">
      <dl>
        <div>
          <dt>{text("Ván", "Games")}</dt>
          <dd>
            {number(played)} <small>{text(`(thắng ${number(won)})`, `(won ${number(won)})`)}</small>
          </dd>
        </div>
        <div>
          <dt>MVP</dt>
          <dd>{number(mvps)}</dd>
        </div>
      </dl>
      {most.length > 0 && (
        <ul aria-label={text("Tướng chơi nhiều nhất", "Most played heroes")}>
          {most.map(({ hero, count }) => (
            <Tip key={hero.id ?? hero.name} label={hero.name} cut>
              <li>
                <HeroPortrait hero={hero} />
                <span>
                  <span className="sr-only">{hero.name}: </span>
                  {number(count)}
                </span>
              </li>
            </Tip>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * A player of a team at a competition at a glance: the photo or mark, the name, the team, lane and standing, where they
 * come from, what they took home (Finals MVP, the matches they were best in, their team's place, their awards), what
 * they did in its published games, and the way on to their page.
 */
export function PlayerPeek({ view, row }: { view: CompetitionView; row: RosterMembershipContent }) {
  const { text, languageTag } = useStreamLocale()
  const statistics = useQuery(statisticsQuery(view.id))
  const player = view.content.players[row.playerId]
  const team = view.content.teams[row.teamId]
  const name = player?.nickname || text("Tuyển thủ", "Player")
  const lane = row.lane ? text(LANE_NAMES[row.lane][0], LANE_NAMES[row.lane][1]) : null
  const standing =
    row.status === "SUBSTITUTE"
      ? text("Dự bị", "Substitute")
      : row.status === "INACTIVE"
        ? text("Không thi đấu", "Inactive")
        : row.status === "ACTIVE"
          ? null
          : text("Chưa xác nhận", "Unconfirmed")
  const country = regionName(player?.country, languageTag)
  return (
    <div className="tn-player-peek">
      <div className="tn-player-peek-head">
        {player?.photoUrl ? (
          <span className="tn-player-peek-photo">
            <StreamImage src={player.photoUrl} name={name} />
          </span>
        ) : (
          <PlayerMark name={name} lane={row.lane} size={52} />
        )}
        <span className="tn-player-peek-name">
          <b>
            <span>{name}</span>
            {row.captain && <CaptainBadge />}
          </b>
          <small>
            <MetaFacts
              facts={[
                (team?.shortName || team?.name) && {
                  key: "team",
                  icon: <StreamIcon name="shield" size={13} />,
                  value: team?.shortName || team?.name,
                },
                lane && row.lane && { key: "lane", icon: <HeroLaneIcon lane={row.lane} />, value: lane },
                standing && { key: "standing", value: standing },
              ]}
            />
          </small>
          {country && (
            <small>
              <RegionMark code={player?.country} size={14} />
              {country}
            </small>
          )}
        </span>
      </div>
      <PlayerHonours view={view} row={row} />
      {(statistics.data?.games ?? 0) > 0 && <PlayerGames view={view} playerId={row.playerId} />}
      <GlanceMore to={`/players/${row.playerId}`}>{text("Mở trang tuyển thủ", "Open the player's page")}</GlanceMore>
    </div>
  )
}
