import { useMemo } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { teamHeroRecords } from "../../../lib/facts-model"
import { gamesText, laneName } from "../../../lib/feed-words"
import { isTelling } from "../../../lib/highlights"
import { PLAYER_LEAST_GAMES, playerLines, widestPools, type PlayerLine } from "../../../lib/player-lines"
import { statsHref } from "../../../lib/statistics-routes"
import { mvpRecords } from "../../../lib/team-draft-model"
import { FactRecords } from "./fact-records"
import { Faces, PlayerName, TeamLogo } from "./player-marks"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { StatsGroup } from "./stats-group"
import { leadersByLane, PlayerLanes } from "./stats-player-lanes"
import { PlayerLeaders, usePlayerLeaders } from "./stats-player-leaders"
import { STATS_PLACES } from "./stats-summary"
import "./stats-players.css"

/** Lines of the heroes a player won most with, and of the widest pools, with the heroes each shows. */
const SIGNATURES = 5
const WIDEST = 5
const POOL_FACES = 7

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
      <ol className="tn-players-pools" data-wide={wide || undefined}>
        {widest.map((line) => {
          const count = line.heroes.length.toLocaleString(languageTag)
          return (
            <li key={line.playerId}>
              <TeamLogo data={data} teamId={line.teamId} />
              <PlayerName data={data} playerId={line.playerId}>
                {line.lane && `${laneName(line.lane, text)}, `}
                {gamesText(line.games, text, languageTag)}
              </PlayerName>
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
 * The players of the games counted, a group of their own: first those who lead each lane, by their score against the
 * others of it where games were read when they ended, else by the games that named them MVP; then those who lead in the
 * end-of-game numbers; then the heroes a player won most with, and the widest hero pools, one of them across the row
 * where the other has nothing to tell. The group stands only where one of them has something to tell. Every player in
 * numbers and every player named MVP open in the panel.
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
  const lanes = useMemo(() => leadersByLane(data, lines, mvpRecords(data.feed).length > 0), [data, lines])
  if (!lines.length) return null
  const named = mvpRecords(data.feed).length
  const all = named.toLocaleString(languageTag)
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
      {lanes.length > 0 && <PlayerLanes data={data} lanes={lanes} />}
      {leaders.cards.length > 0 && <PlayerLeaders data={data} leaders={leaders} />}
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
