import { useMemo, type ReactNode } from "react"
import { Link, useNavigate } from "react-router"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Abbr } from "../../../components/abbr"
import { EntityPageLink } from "../../../components/go-link"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import {
  damageShareOf,
  enoughGames,
  kdaRatio,
  killShare,
  orderValue,
  perGame,
  PLAYER_ORDERS,
  playerLines,
  sortPlayers,
  type PlayerLine,
  type PlayerOrder,
} from "../../../lib/end-stats"
import { gamesText } from "../../../lib/feed-words"
import { statsHref } from "../../../lib/statistics-routes"
import { useKeptRows } from "../../../lib/use-kept-rows"
import { ChoiceMenu } from "./choice-menu"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./stats-player-numbers.css"

/** Players listed before the reader scrolls for more. */
const PLAYERS = 30

/** What each order is called, and what it counts. */
const ORDER_NAMES: Record<PlayerOrder, { name: readonly [string, string]; counts: readonly [string, string] }> = {
  kda: {
    name: ["KDA", "KDA"],
    counts: ["(Hạ gục + Hỗ trợ) / Chết, cộng mọi ván", "(Kills + Assists) / Deaths over all games"],
  },
  kills: { name: ["Hạ gục", "Kills"], counts: ["Hạ gục mỗi ván", "Kills per game"] },
  deaths: { name: ["Chết", "Deaths"], counts: ["Số lần chết mỗi ván, ít nhất trước", "Deaths per game, fewest first"] },
  assists: { name: ["Hỗ trợ", "Assists"], counts: ["Hỗ trợ mỗi ván", "Assists per game"] },
  dealt: { name: ["Gây ra", "Dealt"], counts: ["Sát thương gây ra mỗi ván", "Damage dealt per game"] },
  taken: { name: ["Nhận vào", "Taken"], counts: ["Sát thương nhận vào mỗi ván", "Damage taken per game"] },
  share: {
    name: ["% sát thương", "Damage %"],
    counts: ["Phần sát thương của cả đội mà tuyển thủ gây ra", "The player's share of the team's damage"],
  },
  games: { name: ["Ván", "Games"], counts: ["Số ván đã chơi", "Games played"] },
}

/** The columns of a wide table, and of a phone's beside the one the list is ordered by. */
type Column = "games" | "kda" | "score" | "kp" | "dealt" | "share" | "taken"
const WIDE: Column[] = ["games", "kda", "score", "kp", "dealt", "share", "taken"]
const COLUMN_ORDER: Partial<Record<Column, PlayerOrder>> = {
  games: "games",
  kda: "kda",
  dealt: "dealt",
  share: "share",
  taken: "taken",
}
const compactColumns = (by: PlayerOrder): Column[] => {
  const first: Column = by === "kills" || by === "deaths" || by === "assists" ? "score" : (by as Column)
  return [first, ...(["kda", "score", "dealt"] as Column[]).filter((column) => column !== first)].slice(0, 3)
}

const readOrder = (params: URLSearchParams): PlayerOrder =>
  PLAYER_ORDERS.find((order) => order === params.get("by")) ?? "kda"

/** A figure for each game with one decimal, as the reader writes numbers; a dash where no game tells it. */
function useFigures() {
  const { languageTag } = useStreamLocale()
  return {
    tenths: (value: number | null) =>
      value == null ? "–" : value.toLocaleString(languageTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    whole: (value: number | null) => (value == null ? "–" : Math.round(value).toLocaleString(languageTag)),
    percent: (value: number | null) =>
      value == null ? "–" : value.toLocaleString(languageTag, { style: "percent", maximumFractionDigits: 0 }),
  }
}

/** The player of a line, with the team they played for last. */
function Who({ data, line }: { data: StatsData; line: PlayerLine }) {
  const { text } = useStreamLocale()
  const { view } = data
  const nickname = view.content.players[line.playerId]?.nickname
  const team = line.teamId ? view.content.teams[line.teamId] : undefined
  const name = nickname ?? text("Chưa rõ tên", "Name not known")
  return (
    <span className="tn-ptable-who">
      {team ? (
        <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
      ) : (
        <span />
      )}
      <span>
        <strong>{nickname ? <EntityPageLink kind="PLAYER" id={line.playerId} name={name} /> : name}</strong>
        {team && <small>{team.shortName || team.name}</small>}
      </span>
    </span>
  )
}

type LeaderCard = { order: PlayerOrder; title: string; value: (line: PlayerLine) => string; top: PlayerLine[] }

/**
 * The cards of the players with the highest of a figure, each the leader and the two after; only players with enough
 * games for the figure count. None while no game was read when it ended.
 */
export function usePlayerLeaders(data: StatsData): { cards: LeaderCard[]; players: number } {
  const { text } = useStreamLocale()
  const lines = useMemo(() => playerLines(data.feed.games), [data.feed.games])
  const least = enoughGames(data.feed.games.length)
  const figures = useFigures()
  const cards: Omit<LeaderCard, "top">[] = [
    { order: "kda", title: text("KDA cao nhất", "Best KDA"), value: (line) => figures.tenths(kdaRatio(line.tally)) },
    {
      order: "dealt",
      title: text("Sát thương mỗi ván", "Damage per game"),
      value: (line) => figures.whole(perGame(line.tally.damageDealt, line.tally.dealtGames)),
    },
    {
      order: "taken",
      title: text("Chịu đòn mỗi ván", "Damage taken per game"),
      value: (line) => figures.whole(perGame(line.tally.damageTaken, line.tally.takenGames)),
    },
  ]
  const shown = cards
    .map((card) => ({ ...card, top: sortPlayers(lines, card.order, least).slice(0, 3) }))
    .filter(({ order, top }) => top[0] && orderValue(top[0], order) != null)
  return { cards: shown, players: lines.length }
}

/** The cards of `usePlayerLeaders`, with the way to every player in the panel over the statistics. */
export function PlayerLeaders({
  data,
  leaders: { cards, players },
}: {
  data: StatsData
  leaders: ReturnType<typeof usePlayerLeaders>
}) {
  const { text } = useStreamLocale()
  return (
    <Section
      title={text("Số liệu tuyển thủ", "Players in numbers")}
      rank="part"
      control={
        <Link to={statsHref(data.view.id, { part: "players", scope: data.period?.key })}>
          {text(`Cả ${players} tuyển thủ`, `All ${players} players`)}
          <StreamIcon name="chevronRight" size={15} />
        </Link>
      }
    >
      <ul className="tn-pleaders">
        {cards.map(({ order, title, value, top }) => {
          const [first, ...rest] = top
          return (
            <li key={order}>
              <h4>{title}</h4>
              <p className="tn-pleaders-first">
                <Who data={data} line={first!} />
                <b>{value(first!)}</b>
              </p>
              {rest.length > 0 && (
                <ol className="tn-pleaders-rest" start={2}>
                  {rest.map((line) => (
                    <li key={line.playerId}>
                      <span>
                        {data.view.content.players[line.playerId]?.nickname ?? text("Chưa rõ tên", "Name not known")}
                      </span>
                      <span>{value(line)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

/** The name of a column, underlined where the list is ordered by it; the words above the table choose the order. */
function Head({ column, by }: { column: Column; by: PlayerOrder }) {
  const { text } = useStreamLocale()
  const names: Record<Column, ReactNode> = {
    games: text("Ván", "Games"),
    kda: "KDA",
    score: <Abbr short="K/D/A" long={text("Hạ gục / Chết / Hỗ trợ mỗi ván", "Kills / Deaths / Assists per game")} />,
    kp: (
      <Abbr
        short={text("Tham gia", "KP")}
        long={text("Tham gia hạ gục", "Kill participation")}
        more={text(
          "Phần số hạ gục của đội mà tuyển thủ hạ gục hoặc hỗ trợ",
          "The share of the team's kills the player took or assisted",
        )}
      />
    ),
    dealt: text("Gây ra", "Dealt"),
    share: text("% sát thương", "Damage %"),
    taken: text("Nhận vào", "Taken"),
  }
  const order = COLUMN_ORDER[column] ?? (column === "score" && ["kills", "deaths", "assists"].includes(by) ? by : null)
  return (
    <th scope="col" data-column={column} aria-sort={order === by ? "descending" : "none"}>
      {names[column]}
    </th>
  )
}

function Row({ data, line, columns }: { data: StatsData; line: PlayerLine; columns: Column[] }) {
  const { text, languageTag } = useStreamLocale()
  const figures = useFigures()
  const { tally } = line
  const nickname = data.view.content.players[line.playerId]?.nickname
  const games = gamesText(tally.games, text, languageTag)
  const cells: Record<Column, ReactNode> = {
    games: nickname ? (
      <Tip label={text(`${games} của ${nickname}`, `${games} of ${nickname}`)}>
        <Link
          className="tn-ptable-count"
          to={statsHref(data.view.id, { question: { player: line.playerId }, scope: data.period?.key })}
        >
          {tally.games.toLocaleString(languageTag)}
        </Link>
      </Tip>
    ) : (
      tally.games.toLocaleString(languageTag)
    ),
    kda: <b>{figures.tenths(kdaRatio(tally))}</b>,
    score: tally.scored ? (
      <span className="tn-ptable-score">
        {[tally.kills, tally.deaths, tally.assists].map((total, index) => (
          <span key={index}>{figures.tenths(perGame(total, tally.scored))}</span>
        ))}
      </span>
    ) : (
      "–"
    ),
    kp: figures.percent(killShare(tally)),
    dealt: figures.whole(perGame(tally.damageDealt, tally.dealtGames)),
    share: figures.percent(damageShareOf(tally)),
    taken: figures.whole(perGame(tally.damageTaken, tally.takenGames)),
  }
  return (
    <tr>
      <th scope="row">
        <Who data={data} line={line} />
      </th>
      {columns.map((column) => (
        <td key={column} data-column={column}>
          {cells[column]}
        </td>
      ))}
    </tr>
  )
}

/**
 * The order of the players behind one button that names the one in use and what it counts, as the heroes are ordered:
 * a row of order words would read as a row of tabs.
 */
function OrderMenu({ by, href }: { by: PlayerOrder; href: (order: PlayerOrder) => string }) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const title = text("Xếp theo", "Order by")
  return (
    <div className="tn-ptable-orders">
      <ChoiceMenu
        title={title}
        align="start"
        value={by}
        choices={PLAYER_ORDERS.map((order) => ({ key: order, name: text(...ORDER_NAMES[order].name) }))}
        onChoose={(order) => void navigate(href(order), { replace: true })}
      >
        <button type="button" className="tn-ptable-order">
          <span>{title}</span>
          {text(...ORDER_NAMES[by].name)}
          <StreamIcon name="chevronDown" size={14} />
        </button>
      </ChoiceMenu>
      <p>{text(...ORDER_NAMES[by].counts)}</p>
    </div>
  )
}

/** How many of the games counted were read when they ended, said once above the players. */
function ReadGames({ data }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const games = data.feed.games
  const read = games.filter((game) =>
    game.sides.some((side) => side.stats || side.picks.some((pick) => pick.stats)),
  ).length
  const say = (count: number) => gamesText(count, text, languageTag)
  return (
    <p className="tn-quiet">
      {read === games.length
        ? text(`Số liệu cuối trận của cả ${say(read)}.`, `End of game numbers of all ${say(read)}.`)
        : text(
            `${say(read)} trong ${say(games.length)} có số liệu cuối trận; các số trung bình chỉ tính những ván đó.`,
            `${say(read)} of ${say(games.length)} have end of game numbers; averages count those games only.`,
          )}
    </p>
  )
}

/**
 * Every player of the games counted with what the end screens of their games add up to: kills, deaths and assists per
 * game, the KDA over all of them, the share of the team's kills they took part in, and damage dealt and taken per
 * game, in the panel over the statistics; `params` are those of its address. Players with too few games for an average
 * stand after the others.
 */
export function StatsPlayerNumbers({ data, params }: { data: StatsData; params: URLSearchParams }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const by = readOrder(params)
  const lines = useMemo(() => playerLines(data.feed.games), [data.feed.games])
  const least = enoughGames(data.feed.games.length)
  const sorted = useMemo(() => sortPlayers(lines, by, least), [lines, by, least])
  const { rows, loader } = useKeptRows(sorted, `players|${by}|${data.period?.key ?? ""}`, PLAYERS)
  const read = lines.some(({ tally }) => tally.scored || tally.dealtGames || tally.takenGames)
  const href = (order: PlayerOrder) => {
    const base = statsHref(data.view.id, { part: "players", scope: data.period?.key })
    return order === "kda" ? base : `${base}&by=${order}`
  }
  if (!lines.length)
    return (
      <div className="hub-state">
        <h2>{text("Chưa có ván nào ghi tên tuyển thủ", "No game names its players yet")}</h2>
      </div>
    )
  const columns = compact ? compactColumns(by) : WIDE
  return (
    <div className="tn-players-part">
      <h2 className="sr-only">{text("Tuyển thủ", "Players")}</h2>
      {!read && (
        <p className="tn-quiet">
          {text(
            "Các ván này chưa có số liệu cuối trận, nên chỉ đếm được số ván của từng tuyển thủ.",
            "These games have no end of game numbers yet, so only the games of each player are counted.",
          )}
        </p>
      )}
      {read && <ReadGames data={data} />}
      {read && <OrderMenu by={by} href={href} />}
      {least > 1 && read && (
        <p className="tn-quiet">
          {text(
            `Tuyển thủ chơi dưới ${least} ván có số liệu đứng sau, vì số trung bình của họ chưa nói được nhiều.`,
            `Players with fewer than ${least} games with numbers stand after the others: their averages say little yet.`,
          )}
        </p>
      )}
      <div className="tn-ptable-box">
        <table className="tn-ptable" aria-label={text("Số liệu các tuyển thủ", "Players in numbers")}>
          <thead>
            <tr>
              <th scope="col">{text("Tuyển thủ", "Player")}</th>
              {columns.map((column) => (
                <Head key={column} column={column} by={by} />
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((line) => (
              <Row key={line.playerId} data={data} line={line} columns={columns} />
            ))}
          </tbody>
        </table>
        <InfiniteScroll
          query={loader}
          label={text("Đang tải thêm tuyển thủ", "Loading more players")}
          retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
        />
      </div>
    </div>
  )
}
