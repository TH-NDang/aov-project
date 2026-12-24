import { useMemo, type ReactNode } from "react"
import { Link } from "react-router"
import type { Lane } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Abbr } from "../../../components/abbr"
import { HeadingHelp } from "../../../components/heading-help"
import { DamagePerMinute, Explained, Kda, KdaWord, ScorePerGame, useFigures } from "../../../components/score-per-game"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { damageShareOf, enoughGames, killShare, playerLines, type PlayerLine } from "../../../lib/end-stats"
import { gamesText, laneName } from "../../../lib/feed-words"
import { laneFields, laneScores, type LaneMember } from "../../../lib/lane-field"
import { scoreFigure, scoreRule, scoreTold } from "../../../lib/lane-field-words"
import { playerLines as laneLines } from "../../../lib/player-lines"
import {
  orderPlayers,
  playersHref,
  playersOrders,
  readPlayersView,
  type PlayersOrder,
  type PlayersView,
} from "../../../lib/players-view"
import { damageShareTold, killShareTold } from "../../../lib/score-words"
import { statsHref } from "../../../lib/statistics-routes"
import { LANES } from "../../../lib/tournament-model"
import { useKeptRows } from "../../../lib/use-kept-rows"
import { LaneChoice } from "./lane-choice"
import { NumberBar, NumberRow, NumberTable, type NumberColumn } from "./number-table"
import { OrderMenu } from "./order-menu"
import type { StatsData } from "./stats-data"
import { useReadNote } from "./use-read-note"
import { PlayerWho } from "./who"
import "./stats-numbers.css"

/** Players listed before the reader scrolls for more. */
const PLAYERS = 30

/** What each order is called, and what it counts. */
const ORDER_NAMES: Record<PlayersOrder, { name: readonly [string, string]; counts: readonly [string, string] }> = {
  score: { name: ["Điểm", "Score"], counts: ["Điểm so với người cùng đường", "Score against the players of the lane"] },
  kda: {
    name: ["KDA", "KDA"],
    counts: ["(hạ gục + hỗ trợ) ÷ chết, cộng mọi ván", "(kills + assists) ÷ deaths over all games"],
  },
  kills: { name: ["Hạ gục", "Kills"], counts: ["Hạ gục mỗi ván", "Kills per game"] },
  deaths: { name: ["Chết", "Deaths"], counts: ["Số lần chết mỗi ván, ít nhất trước", "Deaths per game, fewest first"] },
  assists: { name: ["Hỗ trợ", "Assists"], counts: ["Hỗ trợ mỗi ván", "Assists per game"] },
  dealt: { name: ["Gây ra", "Dealt"], counts: ["Sát thương gây ra mỗi phút", "Damage dealt per minute"] },
  taken: { name: ["Nhận vào", "Taken"], counts: ["Sát thương nhận vào mỗi phút", "Damage taken per minute"] },
  share: {
    name: ["% sát thương", "Damage %"],
    counts: ["Phần sát thương của cả đội mà tuyển thủ gây ra", "The player's share of the team's damage"],
  },
  games: { name: ["Ván", "Games"], counts: ["Số ván đã chơi", "Games played"] },
}

/** The columns of a wide table, and of a phone's beside the one the list is ordered by; `each` is kills, deaths and assists. */
type Column = "score" | "games" | "kda" | "each" | "kp" | "dealt" | "share" | "taken"
const WIDE: Column[] = ["score", "games", "kda", "each", "kp", "dealt", "share", "taken"]
const PHONE: Column[] = ["score", "kda", "dealt", "each"]
const PHONE_COLUMNS = 3
/** The column an order is read in. */
const columnOf = (by: PlayersOrder): Column => (by === "kills" || by === "deaths" || by === "assists" ? "each" : by)

function columnsFor(by: PlayersOrder, compact: boolean, scored: boolean): Column[] {
  const all = compact ? [columnOf(by), ...PHONE.filter((column) => column !== columnOf(by))] : WIDE
  const shown = all.filter((column) => scored || column !== "score")
  return compact ? shown.slice(0, PHONE_COLUMNS) : shown
}

/** The name of a column, with what it counts for one its name does not tell. */
function Head({ column }: { column: Column }) {
  const { text } = useStreamLocale()
  switch (column) {
    case "score":
      return <Abbr short={text("Điểm", "Score")} long={text(...ORDER_NAMES.score.counts)} more={scoreRule(text)} />
    case "games":
      return text("Ván", "Games")
    case "kda":
      return <KdaWord />
    case "each":
      return <Abbr short="K/D/A" long={text("Hạ gục / Chết / Hỗ trợ mỗi ván", "Kills / Deaths / Assists per game")} />
    case "kp":
      return (
        <Abbr
          short={text("Tham gia", "KP")}
          long={text("Tham gia hạ gục", "Kill participation")}
          more={text(
            "Phần số hạ gục của đội mà tuyển thủ hạ gục hoặc hỗ trợ",
            "The share of the team's kills the player took or assisted",
          )}
        />
      )
    case "dealt":
      return <Abbr short={text("Gây ra/phút", "Dealt/min")} long={text(...ORDER_NAMES.dealt.counts)} quiet />
    case "share":
      return text("% sát thương", "Damage %")
    case "taken":
      return <Abbr short={text("Nhận vào/phút", "Taken/min")} long={text(...ORDER_NAMES.taken.counts)} quiet />
  }
}

function Row({
  data,
  line,
  lane,
  member,
  columns,
  narrowed,
}: {
  data: StatsData
  line: PlayerLine
  /** The lane they play most. */
  lane: Lane | null
  member: LaneMember | undefined
  columns: NumberColumn[]
  /** Whether every line is of one lane, which then goes without saying. */
  narrowed: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const figures = useFigures()
  const { tally } = line
  const nickname = data.view.content.players[line.playerId]?.nickname
  const games = gamesText(tally.games, text, languageTag)
  const scope = data.period?.key
  const cells: Record<Column, ReactNode> = {
    score: member && lane && (
      <Link className="tn-ptable-count" to={statsHref(data.view.id, { player: line.playerId, scope })}>
        <Explained told={scoreTold(member, { lane }, text, languageTag)}>
          {scoreFigure(member.score.value, languageTag)}
        </Explained>
      </Link>
    ),
    games: nickname ? (
      <Tip label={text(`${games} của ${nickname}`, `${games} of ${nickname}`)}>
        <Link className="tn-ptable-count" to={statsHref(data.view.id, { question: { player: line.playerId }, scope })}>
          {tally.games.toLocaleString(languageTag)}
        </Link>
      </Tip>
    ) : (
      tally.games.toLocaleString(languageTag)
    ),
    kda: <Kda numbers={tally} />,
    each: <ScorePerGame numbers={tally} />,
    kp: <Explained told={killShareTold(tally, text, languageTag)}>{figures.percent(killShare(tally))}</Explained>,
    dealt: <DamagePerMinute numbers={tally} way="dealt" />,
    share: (
      <Explained told={damageShareTold(tally, text, languageTag)}>{figures.percent(damageShareOf(tally))}</Explained>
    ),
    taken: <DamagePerMinute numbers={tally} way="taken" />,
  }
  return (
    <NumberRow
      who={<PlayerWho data={data} line={line} note={lane && !narrowed ? laneName(lane, text) : null} />}
      columns={columns}
      cell={(key) => cells[key as Column]}
    />
  )
}

/**
 * Every player of the games counted with what the end screens of their games add up to: their score against the others
 * of their lane, the KDA, kills, deaths and assists per game, the share of the team's kills they took part in, and damage
 * dealt and taken per minute, in the panel over the statistics; `params` are those of its address. The list narrows to
 * a lane. Players with too few games for an average stand after the others.
 */
export function StatsPlayerNumbers({ data, params }: { data: StatsData; params: URLSearchParams }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { feed } = data
  const least = enoughGames(feed.games.length)
  const lines = useMemo(() => playerLines(feed.games), [feed.games])
  const lanes = useMemo(() => new Map(laneLines(feed).map((line) => [line.playerId, line.lane])), [feed])
  const scores = useMemo(() => laneScores(laneFields(feed)), [feed])
  const scored = scores.size > 0
  const { by, lane } = readPlayersView(params, scored)
  const sorted = useMemo(
    () => orderPlayers(lane ? lines.filter(({ playerId }) => lanes.get(playerId) === lane) : lines, by, least, scores),
    [lines, lanes, lane, by, least, scores],
  )
  const { rows, loader } = useKeptRows(sorted, `players|${by}|${lane ?? ""}|${data.period?.key ?? ""}`, PLAYERS)
  const note = useReadNote(data)
  const read = lines.some(({ tally }) => tally.scored || tally.dealtGames || tally.takenGames)
  const href = (view: Partial<PlayersView>) =>
    playersHref(data.view.id, { by, lane, ...view }, scored, data.period?.key)
  if (!lines.length)
    return (
      <div className="hub-state">
        <h2>{text("Chưa có ván nào ghi tên tuyển thủ", "No game names its players yet")}</h2>
      </div>
    )
  const columns = columnsFor(by, compact, scored).map((column) => ({
    key: column,
    head: <Head column={column} />,
    ordered: column === columnOf(by),
  }))
  return (
    <div className="tn-numbers-part">
      <h2 className="sr-only">{text("Tuyển thủ", "Players")}</h2>
      {read ? (
        <NumberBar
          note={
            <>
              {text(...ORDER_NAMES[by].counts)}
              <HeadingHelp>{note}</HeadingHelp>
            </>
          }
        >
          <OrderMenu
            orders={playersOrders(scored).map((order) => ({ key: order, name: text(...ORDER_NAMES[order].name) }))}
            by={by}
            href={(order) => href({ by: order })}
          />
          <LaneChoice
            lanes={LANES.filter((item) => [...lanes.values()].includes(item))}
            lane={lane}
            href={(next) => href({ lane: next })}
          />
        </NumberBar>
      ) : (
        <p className="tn-quiet">
          {text(
            "Các ván này chưa có số liệu cuối trận, nên chỉ đếm được số ván của từng tuyển thủ.",
            "These games have no end of game numbers yet, so only the games of each player are counted.",
          )}
        </p>
      )}
      <div>
        <NumberTable
          label={text("Số liệu các tuyển thủ", "Players in numbers")}
          first={text("Tuyển thủ", "Player")}
          columns={columns}
        >
          {rows.map((line) => (
            <Row
              key={line.playerId}
              data={data}
              line={line}
              lane={lanes.get(line.playerId) ?? null}
              member={scores.get(line.playerId)}
              columns={columns}
              narrowed={!!lane}
            />
          ))}
        </NumberTable>
        <InfiniteScroll
          query={loader}
          label={text("Đang tải thêm tuyển thủ", "Loading more players")}
          retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
        />
      </div>
    </div>
  )
}
