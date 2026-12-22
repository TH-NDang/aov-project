import { useMemo, type ReactNode } from "react"
import { Link } from "react-router"
import { Kda, KdaWord } from "../../../components/score-per-game"
import { StatLevel } from "../../../components/stat-level"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { speaksFor } from "../../../lib/end-stats"
import { seasonTally, type PlayerSeason, type SeasonGame } from "../../../lib/player-lines"
import { scoreParts } from "../../../lib/score-words"
import { lanePeers, peersText } from "../../../lib/standing"
import { statsHref } from "../../../lib/statistics-routes"
import type { StatsData } from "./stats-data"

/** One figure of the head: a large number, the word under it, and what it counts in a tip. */
function Figure({ value, unit, tip }: { value: ReactNode; unit: string; tip: string }) {
  return (
    <Tip label={tip}>
      <span className="tn-player-figure" tabIndex={0}>
        <b>{value}</b>
        <small>{unit}</small>
      </span>
    </Tip>
  )
}

/**
 * The figures of a player in the games counted: kills, deaths, assists and KDA first where they were read, each with how
 * high it stands among the players of the lane, then games, record, MVPs and heroes, and the way to the games.
 */
export function PlayerFigures({
  data: { view, period, feed },
  season: { line, heroes },
  games: played,
}: {
  data: StatsData
  season: PlayerSeason
  games: SeasonGame[]
}) {
  const { text, languageTag } = useStreamLocale()
  const tally = useMemo(() => seasonTally(played), [played])
  const told = speaksFor(tally.scored, tally.games)
  const peers = useMemo(() => lanePeers(feed, line.playerId), [feed, line.playerId])
  const number = (value: number) => value.toLocaleString(languageTag)
  const scope = period?.key
  return (
    <div className="tn-player-figures" data-told={told || undefined}>
      {told && (
        <>
          {scoreParts(tally, text, languageTag).map(({ key, name, value, tip }) => (
            <div key={key}>
              <Figure value={value} unit={name} tip={tip} />
              {peers && <StatLevel peers={peers} figure={key} />}
            </div>
          ))}
          <div>
            <span className="tn-player-figure">
              <b>
                <Kda numbers={tally} />
              </b>
              <small>
                <KdaWord />
              </small>
            </span>
            {peers && <StatLevel peers={peers} figure="kda" />}
          </div>
        </>
      )}
      <Figure
        value={number(line.games)}
        unit={text("ván", "games")}
        tip={text(`Chơi ${number(line.games)} ván`, `Played ${number(line.games)} games`)}
      />
      <Figure
        value={`${number(line.wins)}–${number(line.games - line.wins)}`}
        unit={text("thắng–thua", "won–lost")}
        tip={text(
          `Thắng ${number(line.wins)}, thua ${number(line.games - line.wins)} ván`,
          `Won ${number(line.wins)}, lost ${number(line.games - line.wins)} games`,
        )}
      />
      <Figure
        value={number(line.mvps)}
        unit="MVP"
        tip={text(`MVP ở ${number(line.mvps)} ván`, `MVP in ${number(line.mvps)} games`)}
      />
      <Figure
        value={number(heroes.length)}
        unit={text("tướng", "heroes")}
        tip={text(`${number(heroes.length)} tướng khác nhau`, `${number(heroes.length)} different heroes`)}
      />
      <Link className="tn-player-games" to={statsHref(view.id, { question: { player: line.playerId }, scope })}>
        {text(`Xem ${number(line.games)} ván`, `See ${number(line.games)} games`)}
        <StreamIcon name="chevronRight" size={15} />
      </Link>
      {told && peers && (
        <p className="tn-player-peers">
          {text(`Mức so với ${peersText(peers, text)} trong giải`, `Set against the ${peersText(peers, text)} here`)}
        </p>
      )}
    </div>
  )
}
