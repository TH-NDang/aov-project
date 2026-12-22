import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { PlayerNumbers as Numbers } from "@aov/community-contracts"
import { kdaRatio, perGame } from "../lib/end-stats"
import { gamesText } from "../lib/feed-words"
import { playerStatisticsQuery } from "../lib/tournament-api"
import { FoldButton } from "./fold-button"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import "./player-numbers.css"

/** Heroes and competitions listed before the rest unfold. */
const SHOWN = 6

/** Figures written as the reader writes numbers; a dash where the games do not tell them. */
function useFigures() {
  const { languageTag } = useStreamLocale()
  return {
    tenths: (value: number | null) =>
      value == null ? "–" : value.toLocaleString(languageTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    whole: (value: number | null) => (value == null ? "–" : Math.round(value).toLocaleString(languageTag)),
    percent: (part: number, whole: number) =>
      whole ? (part / whole).toLocaleString(languageTag, { style: "percent", maximumFractionDigits: 0 }) : "–",
  }
}

/** Kills, deaths and assists per game. */
function Score({ numbers }: { numbers: Numbers }) {
  const { tenths } = useFigures()
  if (!numbers.scored) return <>–</>
  const each = (total: number) => tenths(perGame(total, numbers.scored))
  return (
    <span className="pn-score">
      {each(numbers.kills)}
      <i>/</i>
      {each(numbers.deaths)}
      <i>/</i>
      {each(numbers.assists)}
    </span>
  )
}

/**
 * One line of a list: what it is about, then its games and wins, and the KDA and damage per game where any game of the
 * player tells them.
 */
function Line({ head, numbers, told }: { head: ReactNode; numbers: Numbers; told: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const figures = useFigures()
  return (
    <li className="pn-line" data-told={told || undefined}>
      <span className="pn-line-head">{head}</span>
      <span className="pn-line-games">
        {gamesText(numbers.games, text, languageTag)}
        <small>
          {text(
            `thắng ${figures.percent(numbers.wins, numbers.games)}`,
            `${figures.percent(numbers.wins, numbers.games)} won`,
          )}
        </small>
      </span>
      {told && (
        <>
          <span className="pn-line-kda">
            <b>
              <Score numbers={numbers} />
            </b>
            <small>KDA {figures.tenths(kdaRatio(numbers))}</small>
          </span>
          <span className="pn-line-dealt">
            <b>{figures.whole(perGame(numbers.damageDealt, numbers.dealtGames))}</b>
            <small>{text("gây ra / ván", "dealt / game")}</small>
          </span>
        </>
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
  const query = useQuery(playerStatisticsQuery(playerId))
  const statistics = query.data
  if (!statistics || !statistics.total.games) return null
  const { total, heroes, competitions } = statistics
  const read = Math.max(total.scored, total.dealtGames, total.takenGames)
  const told = total.scored + total.dealtGames > 0
  const say = (count: number) => gamesText(count, text, languageTag)
  const tiles = [
    { key: "games", name: text("Ván đã chơi", "Games played"), value: total.games.toLocaleString(languageTag) },
    { key: "wins", name: text("Tỉ lệ thắng", "Win rate"), value: figures.percent(total.wins, total.games) },
    {
      key: "heroes",
      name: text("Tướng đã dùng", "Heroes used"),
      value: heroes.length.toLocaleString(languageTag),
    },
    {
      key: "competitions",
      name: text("Giải có số liệu", "Tournaments counted"),
      value: competitions.length.toLocaleString(languageTag),
    },
    { key: "kda", name: "KDA", value: figures.tenths(kdaRatio(total)), shown: total.scored },
    {
      key: "score",
      name: text("K/D/A mỗi ván", "K/D/A per game"),
      value: <Score numbers={total} />,
      shown: total.scored,
    },
    {
      key: "dealt",
      name: text("Sát thương gây ra mỗi ván", "Damage dealt per game"),
      value: figures.whole(perGame(total.damageDealt, total.dealtGames)),
      shown: total.dealtGames,
    },
    {
      key: "taken",
      name: text("Sát thương nhận vào mỗi ván", "Damage taken per game"),
      value: figures.whole(perGame(total.damageTaken, total.takenGames)),
      shown: total.takenGames,
    },
  ].filter((tile) => tile.shown !== 0)
  return (
    <section className={`pn ${className}`}>
      {heading(
        text("Thống kê thi đấu", "Match statistics"),
        read
          ? text(
              `${say(total.games)} đã ra sân, ${say(read)} có số liệu cuối trận`,
              `${say(total.games)} played, ${say(read)} with end of game numbers`,
            )
          : null,
      )}
      <dl className="pn-tiles">
        {tiles.map((tile) => (
          <div key={tile.key}>
            <dt>{tile.name}</dt>
            <dd>{tile.value}</dd>
          </div>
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
                told={told}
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
                told={told}
                numbers={competition.numbers}
                head={
                  <Link to={`/competitions/${encodeURIComponent(competition.id)}?tab=stats&view=players`}>
                    {competition.name || text("Giải chưa có tên", "Unnamed tournament")}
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
