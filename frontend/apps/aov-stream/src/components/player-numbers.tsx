import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { PlayerNumbers as Numbers } from "@aov/community-contracts"
import { perGame, speaksFor } from "../lib/end-stats"
import { gamesText } from "../lib/feed-words"
import { kdaRule, scoreParts } from "../lib/score-words"
import { statsHref } from "../lib/statistics-routes"
import { peersText, type StandingFigure } from "../lib/standing"
import { playerStatisticsQuery } from "../lib/tournament-api"
import { FoldButton } from "./fold-button"
import { RecordedCompetitionName } from "./competition-name"
import { Kda, ScorePerGame, useFigures } from "./score-per-game"
import { StatLevel } from "./stat-level"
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

/** A figure of the whole; `rule` says how it is worked out, and one that is not `shown` is left out. */
type Tile = {
  key: string
  name: string
  rule?: string
  value: ReactNode
  tip?: string
  shown?: boolean
  /** What it is set against the others of the lane by. */
  standing?: StandingFigure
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
        <span className="pn-line-kda">
          {kda && (
            <>
              <Tip label={over(numbers.scored)}>
                <b>
                  <ScorePerGame numbers={numbers} />
                </b>
              </Tip>
              <small>
                <Kda numbers={numbers} named />
              </small>
            </>
          )}
        </span>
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
  const { total, heroes, competitions, peers } = statistics
  const scored = speaksFor(total.scored, total.games)
  const dealt = speaksFor(total.dealtGames, total.games)
  const taken = speaksFor(total.takenGames, total.games)
  const read = Math.max(total.scored, total.dealtGames, total.takenGames)
  const say = (count: number) => gamesText(count, text, languageTag)
  // What the end screens tell comes first: it is what a player is weighed by.
  const tiles: Tile[] = [
    ...scoreParts(total, text, languageTag).map((part): Tile => ({ ...part, shown: scored, standing: part.key })),
    {
      key: "kda",
      name: "KDA",
      standing: "kda" as const,
      rule: kdaRule(text),
      value: <Kda numbers={total} />,
      shown: scored,
    },
    {
      key: "dealt",
      name: text("Sát thương gây ra / ván", "Damage dealt per game"),
      value: figures.whole(perGame(total.damageDealt, total.dealtGames)),
      shown: dealt,
      tip: over(total.dealtGames),
    },
    {
      key: "taken",
      name: text("Sát thương nhận / ván", "Damage taken per game"),
      value: figures.whole(perGame(total.damageTaken, total.takenGames)),
      shown: taken,
      tip: over(total.takenGames),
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
  const note = [
    (scored || dealt || taken) &&
      read < total.games &&
      text(`số cuối ván từ ${say(read)}`, `end of game numbers from ${say(read)}`),
    scored && peers && text(`so với ${peersText(peers, text)}`, `set against ${peersText(peers, text)}`),
  ].filter(Boolean)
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
      {heading(text("Thống kê thi đấu", "Match statistics"), note.length ? note.join(", ") : null)}
      <dl className="pn-tiles" data-count={tiles.length}>
        {tiles.map((tile) => (
          <Tip key={tile.key} label={tile.tip}>
            <div data-tile={tile.key}>
              <dt>
                {tile.name}
                {tile.rule && <small>{tile.rule}</small>}
              </dt>
              <dd>{tile.value}</dd>
              {tile.standing && peers && (
                <dd className="pn-level" data-level-row={tile.key === "kda" || undefined}>
                  <StatLevel peers={peers} figure={tile.standing} />
                </dd>
              )}
            </div>
          </Tip>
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
          {head(`pn-competitions-${playerId}`, text("Theo giải", "By tournament"))}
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
