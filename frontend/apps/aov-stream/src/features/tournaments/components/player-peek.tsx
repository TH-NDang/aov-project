import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionLineups, CompetitionView, LineupHero, RosterMembershipContent } from "@aov/community-contracts"
import { CaptainBadge } from "../../../components/captain-badge"
import { regionName } from "../../../components/community-ui"
import { PlayerMark } from "../../../components/player-mark"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { lineupsQuery, statisticsQuery } from "../../../lib/tournament-api"
import { LANE_NAMES } from "../../../lib/tournament-model"
import { HeroPortrait } from "./hero-portrait"
import "./player-peek.css"

/** What a player did in the published games of a competition: how many, how many won, MVPs, the heroes played most. */
function playerGames({ players, heroes, games }: CompetitionLineups, playerId: string) {
  const at = players.findIndex((player) => player.id === playerId)
  const picked = new Map<number, number>()
  let played = 0
  let won = 0
  let mvps = 0
  for (const game of at < 0 ? [] : games)
    for (const [side, team] of [
      ["BLUE", game.blue],
      ["RED", game.red],
    ] as const) {
      const pick = team?.picks.find((line) => line.player === at)
      if (!pick) continue
      played += 1
      if (game.winner === side) won += 1
      if (game.mvp === at) mvps += 1
      picked.set(pick.hero, (picked.get(pick.hero) ?? 0) + 1)
    }
  const most = [...picked]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3)
    .flatMap(([hero, count]): { hero: LineupHero; count: number }[] =>
      heroes[hero] ? [{ hero: heroes[hero], count }] : [],
    )
  return { played, won, mvps, most }
}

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
            {number(played)}
            <small>
              {" · "}
              {text(`thắng ${number(won)}`, `won ${number(won)}`)}
            </small>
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
            <li key={hero.id ?? hero.name} title={hero.name}>
              <HeroPortrait hero={hero} />
              <span>
                <span className="sr-only">{hero.name}: </span>
                {number(count)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * A player of a team at a competition at a glance: the photo or mark, the name, the team, lane and standing, where they
 * come from, what they did in its published games, and the way on to their page.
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
          <small>{[team?.shortName || team?.name, lane, standing].filter(Boolean).join(" · ")}</small>
          {country && (
            <small>
              <RegionMark code={player?.country} size={14} />
              {country}
            </small>
          )}
        </span>
      </div>
      {(statistics.data?.games ?? 0) > 0 && <PlayerGames view={view} playerId={row.playerId} />}
      <Link className="tn-player-peek-more" to={`/players/${row.playerId}`}>
        {text("Mở trang tuyển thủ", "Open the player's page")}
        <StreamIcon name="arrow" size={14} />
      </Link>
    </div>
  )
}
