import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { PlayerNumbers as Numbers } from "@aov/community-contracts"
import { perGame, speaksFor } from "../lib/end-stats"
import { gamesText } from "../lib/feed-words"
import { countsTold, damageTold, scoreParts, winsTold, type Told } from "../lib/score-words"
import { statsHref } from "../lib/statistics-routes"
import type { StandingFigure } from "../lib/standing"
import { playerStatisticsQuery } from "../lib/tournament-api"
import { FoldButton } from "./fold-button"
import { RecordedCompetitionName } from "./competition-name"
import { DamagePerGame, Explained, Kda, ScorePerGame, useFigures, WonShare } from "./score-per-game"
import { StatLevel } from "./stat-level"
import { StatNote } from "./stat-note"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import "./player-numbers.css"

/** Heroes and competitions listed before the rest unfold. */
const SHOWN = 6

/**
 * A figure of the whole: `rule` says in a few signs how it is worked out and `told` what it means and the counts it comes
 * from. One that is not `shown` is left out.
 */
type Tile = {
  key: string
  name: string
  rule?: string
  value: string
  told: Told | null
  shown?: boolean
  /** What it is set against the others of the lane by. */
  standing?: StandingFigure
}

/** Which figures the player's games tell: the lists keep a column for each of these. */
type Columns = { kda: boolean; dealt: boolean }

/**
 * One line of a list: what it is about, then its games and wins, and where any game of the player tells them the KDA
 * and the damage per game. A line whose games tell a figure too seldom leaves its place empty: most of a long career
 * was never read, and dashes down the whole list would say no more.
 */
function Line({ head, numbers, columns }: { head: ReactNode; numbers: Numbers; columns: Columns }) {
  const { text, languageTag } = useStreamLocale()
  const kda = speaksFor(numbers.scored, numbers.games)
  const dealt = speaksFor(numbers.dealtGames, numbers.games)
  return (
    <li className="pn-line" data-kda={columns.kda || undefined} data-dealt={columns.dealt || undefined}>
      <span className="pn-line-head">{head}</span>
      <span className="pn-line-games">
        {gamesText(numbers.games, text, languageTag)}
        <small>
          <WonShare numbers={numbers} />
        </small>
      </span>
      {columns.kda && (
        <span className="pn-line-kda">
          {kda && (
            <>
              <b>
                <ScorePerGame numbers={numbers} />
              </b>
              <small>
                <Kda numbers={numbers} named />
              </small>
            </>
          )}
        </span>
      )}
      {columns.dealt && (
        <span className="pn-line-dealt">
          {dealt && (
            <>
              <b>
                <DamagePerGame numbers={numbers} way="dealt" />
              </b>
              <small>{text("gây ra / ván", "dealt / game")}</small>
            </>
          )}
        </span>
      )}
    </li>
  )
}

/** A list that shows its first lines and unfolds the rest. */
function Folded<T>({
  items,
  more,
  line,
}: {
  items: T[]
  more: (rest: number) => string
  line: (item: T) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const shown = open ? items : items.slice(0, SHOWN)
  return (
    <>
      <ol className="pn-lines">{shown.map(line)}</ol>
      <FoldButton
        fold={{ folds: items.length > SHOWN, open, toggle: () => setOpen(!open) }}
        more={more(items.length - SHOWN)}
      />
    </>
  )
}

/**
 * What the published games a player sat in add up to, read from their end screens: in all, by hero and by competition.
 * Unlike the rosters, these are games the player played. Nothing shows while no published game seats the player.
 */
export function PlayerNumbers({
  playerId,
  className = "",
}: {
  playerId: string
  /** Places the part on its page. */
  className?: string
}) {
  const { text, languageTag } = useStreamLocale()
  const figures = useFigures()
  const query = useQuery(playerStatisticsQuery(playerId))
  const statistics = query.data
  if (!statistics || !statistics.total.games) return null
  const { total, heroes, competitions, peers } = statistics
  const scored = speaksFor(total.scored, total.games)
  const dealt = speaksFor(total.dealtGames, total.games)
  const taken = speaksFor(total.takenGames, total.games)
  const counted = countsTold(
    { games: total.games, heroes: heroes.length, competitions: competitions.length },
    text,
    languageTag,
  )
  // What the end screens tell comes first: it is what a player is weighed by.
  const tiles: Tile[] = [
    ...scoreParts(total, text, languageTag).map((part): Tile => ({ ...part, shown: scored, standing: part.key })),
    {
      key: "dealt",
      name: text("Sát thương gây ra / ván", "Damage dealt per game"),
      value: figures.whole(perGame(total.damageDealt, total.dealtGames)),
      told: damageTold(total, "dealt", text, languageTag),
      shown: dealt,
    },
    {
      key: "taken",
      name: text("Sát thương nhận / ván", "Damage taken per game"),
      value: figures.whole(perGame(total.damageTaken, total.takenGames)),
      told: damageTold(total, "taken", text, languageTag),
      shown: taken,
    },
    {
      key: "games",
      name: text("Ván đã chơi", "Games played"),
      value: total.games.toLocaleString(languageTag),
      told: counted.games,
    },
    {
      key: "wins",
      name: text("Tỉ lệ thắng", "Win rate"),
      value: figures.percent(total.wins / total.games),
      told: winsTold(total, text, languageTag),
    },
    {
      key: "heroes",
      name: text("Tướng đã dùng", "Heroes used"),
      value: heroes.length.toLocaleString(languageTag),
      told: counted.heroes,
    },
    {
      key: "competitions",
      name: text("Giải có số liệu", "Tournaments counted"),
      value: competitions.length.toLocaleString(languageTag),
      told: counted.competitions,
    },
  ].filter((tile) => tile.shown !== false)
  // Three numbers with strokes between them say nothing by themselves, so each list names them once over its lines.
  const head = (id: string, title: string) => (
    <div className="pn-head">
      <h3 id={id}>{title}</h3>
      {scored && (
        <span data-dealt={dealt || undefined}>
          {text("hạ gục / chết / hỗ trợ mỗi ván", "kills / deaths / assists per game")}
        </span>
      )}
    </div>
  )
  return (
    <section className={`pn ${className}`}>
      <div className="tn-heading" data-flush="">
        <h2>
          {text("Thống kê thi đấu", "Match statistics")}{" "}
          {(scored || dealt || taken) && (
            <StatNote
              what={text("số cuối ván", "end of game numbers")}
              read={Math.max(total.scored, total.dealtGames, total.takenGames)}
              games={total.games}
              peers={scored ? peers : null}
            />
          )}
        </h2>
      </div>
      <dl className="pn-tiles" data-count={tiles.length}>
        {tiles.map((tile) => (
          <div key={tile.key} data-tile={tile.key}>
            <dt>
              <Explained told={tile.told} name>
                {tile.name}
                {tile.rule && <small>{tile.rule}</small>}
              </Explained>
            </dt>
            <dd>
              <Explained told={tile.told} focus>
                {tile.value}
              </Explained>
            </dd>
            {tile.standing && peers && (
              <dd className="pn-level" data-level-row={tile.key === "kda" || undefined}>
                <StatLevel peers={peers} figure={tile.standing} />
              </dd>
            )}
          </div>
        ))}
      </dl>
      <div className="pn-lists">
        <section aria-labelledby={`pn-heroes-${playerId}`}>
          {head(`pn-heroes-${playerId}`, text("Tướng đã chơi", "Heroes played"))}
          <Folded
            items={heroes}
            more={(rest) => text(`Xem thêm ${rest} tướng`, `Show ${rest} more heroes`)}
            line={(hero) => (
              <Line
                key={hero.id ?? hero.name}
                columns={{ kda: scored, dealt }}
                numbers={hero.numbers}
                head={
                  <>
                    <StreamImage src={hero.iconUrl} name={hero.name} />
                    <strong>{hero.name}</strong>
                  </>
                }
              />
            )}
          />
        </section>
        <section aria-labelledby={`pn-competitions-${playerId}`}>
          {head(`pn-competitions-${playerId}`, text("Theo giải", "By tournament"))}
          <Folded
            items={competitions}
            more={(rest) => text(`Xem thêm ${rest} giải`, `Show ${rest} more tournaments`)}
            line={(competition) => (
              <Line
                key={competition.id}
                columns={{ kda: scored, dealt }}
                numbers={competition.numbers}
                head={
                  <Link to={statsHref(competition.id, { player: playerId })}>
                    {competition.name ? (
                      <RecordedCompetitionName name={competition.name} id={competition.id} />
                    ) : (
                      text("Giải chưa có tên", "Unnamed tournament")
                    )}
                  </Link>
                }
              />
            )}
          />
        </section>
      </div>
    </section>
  )
}
