import { useMemo } from "react"
import { Link } from "react-router"
import type { Lane } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { teamHeroRecords } from "../../../lib/facts-model"
import { gamesText, laneName } from "../../../lib/feed-words"
import { isTelling } from "../../../lib/highlights"
import {
  laneLeaders,
  PLAYER_LEAST_GAMES,
  playerLines,
  widestPools,
  type PlayerHero,
  type PlayerLine,
} from "../../../lib/player-lines"
import { statsHref } from "../../../lib/statistics-routes"
import { mvpRecords } from "../../../lib/team-draft-model"
import { LANES } from "../../../lib/tournament-model"
import { FactRecords } from "./fact-records"
import { HeroPortrait } from "./hero-portrait"
import { PlayerLeaders, usePlayerLeaders } from "./stats-player-numbers"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { StatsGroup } from "./stats-group"
import { STATS_PLACES } from "./stats-summary"
import "./stats-players.css"

/** Players each lane shows, the first one large with their heroes. */
const PER_LANE = 4
/** Heroes beside the first player of a lane. */
const LEAD_FACES = 3
/** Lines of the heroes a player won most with, and of the widest pools, with the heroes each shows. */
const SIGNATURES = 5
const WIDEST = 5
const POOL_FACES = 7

/** A team's logo on a small plate, its short name said where the logo fails. */
function TeamLogo({ data, teamId }: { data: StatsData; teamId: string | null }) {
  const team = teamId ? data.view.content.teams[teamId] : undefined
  return (
    <span className="tn-players-logo">
      {team && <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />}
    </span>
  )
}

/** A player's name, leading to the games their seat names. */
function PlayerLink({ data, line }: { data: StatsData; line: PlayerLine }) {
  const { text } = useStreamLocale()
  const name = data.view.content.players[line.playerId]?.nickname || text("Chưa rõ tên", "Name not known")
  return <Link to={statsHref(data.view.id, { player: line.playerId, scope: data.period?.key })}>{name}</Link>
}

/** The heroes a player played most, each with its games in a corner; pointed at, the hero says its games and wins. */
function Faces({ heroes, count }: { heroes: PlayerHero[]; count: number }) {
  const { text, languageTag } = useStreamLocale()
  const number = (value: number) => value.toLocaleString(languageTag)
  return (
    <span className="tn-players-faces">
      {heroes.slice(0, count).map(({ hero, games, wins }) => (
        <Tip
          key={hero.key}
          label={hero.name}
          line={text(`${number(games)} ván, thắng ${number(wins)}`, `${number(games)} games, won ${number(wins)}`)}
        >
          <span className="tn-players-face" tabIndex={0}>
            <HeroPortrait hero={hero} />
            <b>{number(games)}</b>
          </span>
        </Tip>
      ))}
    </span>
  )
}

/** How many games named a player MVP, which says so when pointed at. */
function Mvps({ line, lead }: { line: PlayerLine; lead?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const count = line.mvps.toLocaleString(languageTag)
  return (
    <Tip label={text(`MVP ở ${count} ván`, `MVP in ${count} games`)}>
      {lead ? (
        <span className="tn-players-mvp" tabIndex={0}>
          <b>{count}</b>
          <small>MVP</small>
        </span>
      ) : (
        <b className="tn-players-mvps" tabIndex={0}>
          {count}
        </b>
      )}
    </Tip>
  )
}

/** One lane: its players named MVP most often, the first with the heroes they played most. */
function LaneColumn({ data, lane, players }: { data: StatsData; lane: Lane; players: PlayerLine[] }) {
  const { text, languageTag } = useStreamLocale()
  const [lead, ...rest] = players
  if (!lead) return null
  const team = lead.teamId ? data.view.content.teams[lead.teamId] : undefined
  return (
    <section className="tn-players-lane">
      <h4>
        <HeroLaneIcon lane={lane} size={18} />
        {laneName(lane, text)}
      </h4>
      <div className="tn-players-lead">
        <TeamLogo data={data} teamId={lead.teamId} />
        <span className="tn-players-name">
          <PlayerLink data={data} line={lead} />
          <small>{team?.shortName || team?.name}</small>
        </span>
        <Mvps line={lead} lead />
        <span className="tn-players-record">
          {gamesText(lead.games, text, languageTag)}
          {text(`, thắng ${lead.wins.toLocaleString(languageTag)}`, `, won ${lead.wins.toLocaleString(languageTag)}`)}
        </span>
        <Faces heroes={lead.heroes} count={LEAD_FACES} />
      </div>
      {rest.length > 0 && (
        <ol>
          {rest.map((line) => (
            <li key={line.playerId}>
              <TeamLogo data={data} teamId={line.teamId} />
              <PlayerLink data={data} line={line} />
              <Mvps line={line} />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/**
 * The players who played the most heroes, each with those heroes and their number; alone in their row (`wide`), in two
 * columns on a wide screen.
 */
function WidestPools({ data, widest, wide }: { data: StatsData; widest: PlayerLine[]; wide: boolean }) {
  const { text, languageTag } = useStreamLocale()
  if (!widest.length) return null
  return (
    <Section
      title={text("Tủ tướng rộng nhất", "Widest hero pools")}
      note={text("số tướng đã chơi", "heroes played")}
      rank="part"
    >
      <ol className="tn-fact-list tn-players-pools" data-wide={wide || undefined}>
        {widest.map((line) => {
          const count = line.heroes.length.toLocaleString(languageTag)
          return (
            <li key={line.playerId}>
              <TeamLogo data={data} teamId={line.teamId} />
              <span className="tn-players-name">
                <PlayerLink data={data} line={line} />
                <small>
                  {line.lane && `${laneName(line.lane, text)}, `}
                  {gamesText(line.games, text, languageTag)}
                </small>
              </span>
              <Faces heroes={line.heroes} count={POOL_FACES} />
              <Tip label={text(`${count} tướng khác nhau`, `${count} different heroes`)}>
                <span className="tn-players-count" tabIndex={0}>
                  <b>{count}</b>
                  <small>{text("tướng", line.heroes.length === 1 ? "hero" : "heroes")}</small>
                </span>
              </Tip>
            </li>
          )
        })}
      </ol>
    </Section>
  )
}

/**
 * The players of the games counted, a group of their own: first those who lead in the end-of-game numbers, where games
 * were read when they ended; by lane, those named MVP most often with the heroes they played most, where a game names
 * an MVP; then the heroes a player won most with, and the widest hero pools, one of
 * them across the row where the other has nothing to tell. The group stands only where one of them has something to
 * tell. The whole ranking of the players named MVP opens in the panel.
 */
export function StatsPlayers({ data }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const lines = useMemo(() => playerLines(data.feed), [data.feed])
  const leaders = usePlayerLeaders(data)
  const signatures = useMemo(
    () =>
      teamHeroRecords(data.feed, SIGNATURES * 2)
        .filter((record) => record.playerId && isTelling(record))
        .slice(0, SIGNATURES),
    [data.feed],
  )
  // A pool is told among the players who played a good part of the games: a quarter of the most any player had.
  const widest = useMemo(() => {
    const least = Math.max(PLAYER_LEAST_GAMES, Math.round(Math.max(0, ...lines.map(({ games }) => games)) / 4))
    return widestPools(lines, WIDEST, least)
  }, [lines])
  if (!lines.length) return null
  // The panel ranks every player a game named MVP. Where no game names one, a lane could only rank its players by their
  // wins, which are their teams' and would repeat the teams' order under every lane: the lanes are left out.
  const named = mvpRecords(data.feed).length
  const all = named.toLocaleString(languageTag)
  const lanes =
    named > 0
      ? LANES.map((lane) => ({ lane, players: laneLeaders(lines, lane, PER_LANE) })).filter(
          ({ players }) => players.length > 0,
        )
      : []
  if (!leaders.cards.length && !lanes.length && !signatures.length && !widest.length) return null
  return (
    <StatsGroup
      id={STATS_PLACES.players}
      title={text("Tuyển thủ", "Players")}
      control={
        named > 0 && (
          <Link to={statsHref(data.view.id, { part: "mvps", scope: data.period?.key })}>
            {text(`Cả ${all} MVP`, `All ${all} MVPs`)}
            <StreamIcon name="chevronRight" size={15} />
          </Link>
        )
      }
    >
      {leaders.cards.length > 0 && <PlayerLeaders data={data} leaders={leaders} />}
      {lanes.length > 0 && (
        <Section
          title={text("Nổi bật từng vị trí", "Best by lane")}
          note={text("theo số ván MVP", "by MVP games")}
          rank="part"
        >
          <div className="tn-players-lanes">
            {lanes.map(({ lane, players }) => (
              <LaneColumn key={lane} data={data} lane={lane} players={players} />
            ))}
          </div>
        </Section>
      )}
      {(signatures.length > 0 || widest.length > 0) && (
        <div className="tn-players-pair">
          {signatures.length > 0 && (
            <FactRecords
              data={data}
              records={{ teams: signatures, pairs: [], duels: [] }}
              title={text("Tướng tủ", "Signature heroes")}
              wide={!widest.length}
            />
          )}
          <WidestPools data={data} widest={widest} wide={!signatures.length} />
        </div>
      )}
    </StatsGroup>
  )
}
