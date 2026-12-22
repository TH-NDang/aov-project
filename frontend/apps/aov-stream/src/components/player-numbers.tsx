import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { PlayerNumbers as Numbers } from "@aov/community-contracts"
import { kdaRatio, perGame, speaksFor } from "../lib/end-stats"
import { gamesText } from "../lib/feed-words"
import { statsHref } from "../lib/statistics-routes"
import { playerStatisticsQuery } from "../lib/tournament-api"
import { FoldButton } from "./fold-button"
import { RecordedCompetitionName } from "./competition-name"
import { ScorePerGame, useFigures } from "./score-per-game"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./player-numbers.css"

/** Heroes and competitions listed before the rest unfold. */
const SHOWN = 6

/** Says how many games an average is taken over. */
function useOver() {
  const { text, languageTag } = useStreamLocale()
  return (count: number) => {
    const read = gamesText(count, text, languageTag)
    return text(`Tính trên ${read} có số cuối ván`, `Over the ${read} with end of game numbers`)
  }
}

/** Which figures the player's games tell: the lists keep a column for each of these. */
type Told = { kda: boolean; dealt: boolean }

/**
 * One line of a list: what it is about, then its games and wins, and where any game of the player tells them the KDA
 * and the damage per game. A line whose games tell a figure too seldom leaves its place empty: most of a long career
 * was never read, and dashes down the whole list would say no more.
 */
function Line({ head, numbers, told }: { head: ReactNode; numbers: Numbers; told: Told }) {
  const { text, languageTag } = useStreamLocale()
  const figures = useFigures()
  const over = useOver()
  const kda = speaksFor(numbers.scored, numbers.games)
  const dealt = speaksFor(numbers.dealtGames, numbers.games)
  const won = figures.percent(numbers.games ? numbers.wins / numbers.games : null)
  return (
    <li className="pn-line" data-kda={told.kda || undefined} data-dealt={told.dealt || undefined}>
      <span className="pn-line-head">{head}</span>
      <span className="pn-line-games">
        {gamesText(numbers.games, text, languageTag)}
        <small>{text(`thắng ${won}`, `${won} won`)}</small>
      </span>
      {told.kda && (
        <Tip label={kda ? over(numbers.scored) : null}>
          <span className="pn-line-kda">
            {kda && (
              <>
                <b>
                  <ScorePerGame numbers={numbers} />
                </b>
                <small>KDA {figures.tenths(kdaRatio(numbers))}</small>
              </>
            )}
          </span>
        </Tip>
      )}
      {told.dealt && (
        <Tip label={dealt ? over(numbers.dealtGames) : null}>
          <span className="pn-line-dealt">
            {dealt && (
              <>
                <b>{figures.whole(perGame(numbers.damageDealt, numbers.dealtGames))}</b>
                <small>{text("gây ra / ván", "dealt / game")}</small>
              </>
            )}
          </span>
        </Tip>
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
  heading,
}: {
  playerId: string
  /** Places the part on its page. */
  className?: string
  heading: (title: string, note: string | null) => ReactNode
}) {
  const { text, languageTag } = useStreamLocale()
  const figures = useFigures()
  const over = useOver()
  const query = useQuery(playerStatisticsQuery(playerId))
  const statistics = query.data
  if (!statistics || !statistics.total.games) return null
  const { total, heroes, competitions } = statistics
  const scored = speaksFor(total.scored, total.games)
  const dealt = speaksFor(total.dealtGames, total.games)
  const taken = speaksFor(total.takenGames, total.games)
  const read = Math.max(total.scored, total.dealtGames, total.takenGames)
  const say = (count: number) => gamesText(count, text, languageTag)
  // What the end screens tell comes first: it is what a player is weighed by.
  const tiles = [
    {
      key: "score",
      name: text("K/D/A mỗi ván", "K/D/A per game"),
      value: <ScorePerGame numbers={total} />,
      shown: scored,
      over: total.scored,
    },
    { key: "kda", name: "KDA", value: figures.tenths(kdaRatio(total)), shown: scored, over: total.scored },
    {
      key: "dealt",
      name: text("Sát thương gây ra / ván", "Damage dealt per game"),
      value: figures.whole(perGame(total.damageDealt, total.dealtGames)),
      shown: dealt,
      over: total.dealtGames,
    },
    {
      key: "taken",
      name: text("Sát thương nhận / ván", "Damage taken per game"),
      value: figures.whole(perGame(total.damageTaken, total.takenGames)),
      shown: taken,
      over: total.takenGames,
    },
    { key: "games", name: text("Ván đã chơi", "Games played"), value: total.games.toLocaleString(languageTag) },
    { key: "wins", name: text("Tỉ lệ thắng", "Win rate"), value: figures.percent(total.wins / total.games) },
    { key: "heroes", name: text("Tướng đã dùng", "Heroes used"), value: heroes.length.toLocaleString(languageTag) },
    {
      key: "competitions",
      name: text("Giải có số liệu", "Tournaments counted"),
      value: competitions.length.toLocaleString(languageTag),
    },
  ].filter((tile) => tile.shown !== false)
  return (
    <section className={`pn ${className}`}>
      {heading(
        text("Thống kê thi đấu", "Match statistics"),
        (scored || dealt || taken) && read < total.games
          ? text(`số cuối ván từ ${say(read)}`, `end of game numbers from ${say(read)}`)
          : null,
      )}
      <dl className="pn-tiles" data-count={tiles.length}>
        {tiles.map((tile) => (
          <Tip key={tile.key} label={tile.over ? over(tile.over) : null}>
            <div>
              <dt>{tile.name}</dt>
              <dd>{tile.value}</dd>
            </div>
          </Tip>
        ))}
      </dl>
      <div className="pn-lists">
        <section aria-labelledby={`pn-heroes-${playerId}`}>
          <h3 id={`pn-heroes-${playerId}`}>{text("Tướng đã chơi", "Heroes played")}</h3>
          <Folded
            items={heroes}
            more={(rest) => text(`Xem thêm ${rest} tướng`, `Show ${rest} more heroes`)}
            line={(hero) => (
              <Line
                key={hero.id ?? hero.name}
                told={{ kda: scored, dealt }}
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
          <h3 id={`pn-competitions-${playerId}`}>{text("Theo giải", "By tournament")}</h3>
          <Folded
            items={competitions}
            more={(rest) => text(`Xem thêm ${rest} giải`, `Show ${rest} more tournaments`)}
            line={(competition) => (
              <Line
                key={competition.id}
                told={{ kda: scored, dealt }}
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
