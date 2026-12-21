import { useDeferredValue, useMemo } from "react"
import { Link, useNavigate } from "react-router"
import type { Lane } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Abbr } from "../../../components/abbr"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { laneName, shownText } from "../../../lib/feed-words"
import { heroLines, needsBans, type HeroOrder } from "../../../lib/hero-model"
import {
  heroesHref,
  heroOrders,
  laneNote,
  namedLike,
  ORDER_WORDS,
  playsLane,
  readHeroesView,
  type HeroesView,
} from "../../../lib/heroes-view"
import { LANE_WORDS } from "../../../lib/question-words"
import { statsHref } from "../../../lib/statistics-routes"
import { LANES } from "../../../lib/tournament-model"
import { useEntryState } from "../../../lib/use-entry-state"
import { ChoiceMenu } from "./choice-menu"
import { ChoiceTrack } from "./choice-track"
import { FewGames } from "./fact-few"
import { FateLegend } from "./fate-bar"
import { HeroShelves } from "./hero-shelves"
import { HeroTable } from "./hero-table"
import type { StatsData } from "./stats-data"
import { Tip } from "../../../components/stream-tip"
import "./stats-heroes.css"

type Href = (next: Partial<HeroesView>) => string

/**
 * Every hero of the games counted, as faces on shelves or in a table, found by name and narrowed to a lane, in a panel
 * over the statistics; `params` are those of its address. The order is a row of words, one press from another.
 */
export function StatsHeroes({ data, params }: { data: StatsData; params: URLSearchParams }) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const compact = usePageLayout() === "compact"
  const [q, setQ] = useEntryState<string>("search", "")
  const search = useDeferredValue(q.trim())
  const games = data.feed.games.length
  const lines = useMemo(() => heroLines(data.records, games), [data.records, games])
  const lanes = useMemo(() => LANES.filter((lane) => lines.some((line) => playsLane(line, lane))), [lines])
  const { counted } = data
  const orders = heroOrders(counted)
  const read = readHeroesView(params, orders)
  const { by, table, lane }: HeroesView = { ...read, lane: lanes.find((item) => item === read.lane) ?? null }
  const inLane = useMemo(() => (lane ? lines.filter((line) => playsLane(line, lane)) : lines), [lines, lane])
  const found = useMemo(() => namedLike(inLane, search), [inLane, search])
  const ofShown = counted.shown > 0 && (table || needsBans(by))
  const href: Href = (next) => heroesHref(data.view.id, { by, table, lane, ...next }, data.period?.key)
  if (!lines.length) return <NoHeroes data={data} />
  const name = [by, lane, search, data.period?.key].join("|")
  const count = text(`${found.length} tướng`, `${found.length} ${found.length === 1 ? "hero" : "heroes"}`)
  return (
    <div className="tn-heroes">
      <h2 className="sr-only">{text("Tướng", "Heroes")}</h2>
      <p className="sr-only" role="status">
        {(search || lane) && found.length > 0 && count}
      </p>
      <div className="tn-heroes-list" data-narrowed={!!(search || lane) || undefined}>
        <div className="tn-heroes-bar">
          <label className="tn-heroes-search">
            <StreamIcon name="search" size={16} />
            <input
              type="search"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              onKeyDown={(event) => {
                // Enter opens the hero once the name leaves only one.
                if (event.key === "Enter" && !event.nativeEvent.isComposing && found.length === 1)
                  void navigate(statsHref(data.view.id, { hero: found[0]!.hero, scope: data.period?.key }))
              }}
              placeholder={text("Tìm tướng", "Find a hero")}
              aria-label={text("Tìm tướng", "Find a hero")}
            />
          </label>
          {lanes.length > 0 &&
            (compact ? (
              <LaneMenu lanes={lanes} lane={lane} href={href} />
            ) : (
              <LaneTrack lanes={lanes} lane={lane} href={href} />
            ))}
          <ViewSwitch table={table} compact={compact} href={href} />
        </div>
        <div className="tn-heroes-orders">
          {table && !compact ? (
            // The note of a lane counts its heroes already, unless a name narrows them further; the line stays, empty,
            // so the legend keeps the end of the row.
            <p>{(!lane || found.length < inLane.length) && count}</p>
          ) : (
            <OrderMenu orders={orders} by={by} href={href} />
          )}
          <FateLegend counted={counted} />
        </div>
        <FewGames games={ofShown ? counted.shown : games} only={ofShown ? shownText(counted, text) : ""} />
        {lane && <LaneCount heroes={inLane.length} lane={lane} />}
        {!found.length ? (
          <p className="tn-heroes-none" role="status">
            {text(`Không có tướng nào tên “${search}”`, `No hero is called “${search}”`)}
            {lane ? text(` chơi ${LANE_WORDS[lane][0]}.`, ` ${LANE_WORDS[lane][1]}.`) : "."}
            {lane && (
              <Link replace to={href({ lane: null })}>
                {text("Tìm ở mọi đường", "Search every lane")}
              </Link>
            )}
          </p>
        ) : table ? (
          <HeroTable data={data} lines={found} view={{ by, table, lane }} name={name} href={href} />
        ) : (
          <HeroShelves data={data} lines={found} by={by} name={name} />
        )}
      </div>
    </div>
  )
}

/** Games whose lineups nobody recorded can still be found by team and result. */
function NoHeroes({ data }: { data: StatsData }) {
  const { text } = useStreamLocale()
  return (
    <div className="hub-state">
      <h2>
        {data.period
          ? text("Các ván này chưa ghi tướng.", "The heroes of these games are not recorded.")
          : text("Giải này chưa ghi tướng của các ván.", "The heroes of this tournament's games are not recorded.")}
      </h2>
      <div className="hub-state-actions">
        <Link className="cp-button" to={statsHref(data.view.id, { part: "games", scope: data.period?.key })}>
          {text("Xem các ván", "See the games")}
        </Link>
      </div>
    </div>
  )
}

type LaneChoice = { lanes: Lane[]; lane: Lane | null; href: Href }

/** The lanes as their marks; the lane in use lets go when pressed again. */
function LaneTrack({ lanes, lane, href }: LaneChoice) {
  const { text } = useStreamLocale()
  return (
    <ChoiceTrack
      label={text("Đường", "Lane")}
      replace
      value={lane}
      choices={[
        { key: null, name: text("Mọi đường", "All lanes"), to: href({ lane: null }) },
        ...lanes.map((item) => ({
          key: item,
          name: <HeroLaneIcon lane={item} size={20} />,
          label: laneName(item, text),
          title: laneName(item, text),
          to: href({ lane: lane === item ? null : item }),
        })),
      ]}
    />
  )
}

/** How many heroes a lane holds; pointed at or tapped, which of them it holds and what their figures count. */
function LaneCount({ heroes, lane }: { heroes: number; lane: Lane }) {
  const { text } = useStreamLocale()
  const { count, rule, figures } = laneNote(heroes, lane, text)
  return (
    <p className="tn-quiet">
      <Abbr plain short={count} long={rule} more={figures} />
    </p>
  )
}

/** On a phone the lanes are a menu named by the one in use. */
function LaneMenu({ lanes, lane, href }: LaneChoice) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const all = text("Mọi đường", "All lanes")
  return (
    <ChoiceMenu
      title={text("Đường", "Lane")}
      value={lane}
      choices={[
        { key: null, name: all, mark: null },
        ...lanes.map((item) => ({
          key: item,
          name: laneName(item, text),
          mark: <HeroLaneIcon lane={item} size={18} />,
        })),
      ]}
      onChoose={(item) => void navigate(href({ lane: item }), { replace: true })}
    >
      <button type="button" className="tn-heroes-lane">
        {lane && <HeroLaneIcon lane={lane} size={16} />}
        {lane ? laneName(lane, text) : all}
        <StreamIcon name="chevronRight" size={14} />
      </button>
    </ChoiceMenu>
  )
}

/**
 * The order of the heroes behind one button that names the one in use, as the lane is chosen on a phone: a row of
 * order words would read as a row of tabs.
 */
function OrderMenu({ orders, by, href }: { orders: HeroOrder[]; by: HeroOrder; href: Href }) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const title = text("Xếp theo", "Order by")
  return (
    <ChoiceMenu
      title={title}
      align="start"
      value={by}
      choices={orders.map((order) => ({ key: order, name: text(...ORDER_WORDS[order].name) }))}
      onChoose={(order) => void navigate(href({ by: order }), { replace: true })}
    >
      <button type="button" className="tn-heroes-order">
        <span>{title}</span>
        {text(...ORDER_WORDS[by].name)}
        <StreamIcon name="chevronDown" size={14} />
      </button>
    </ChoiceMenu>
  )
}

/** Faces or numbers: one button that shows the other, by its mark alone on a phone. */
function ViewSwitch({ table, compact, href }: { table: boolean; compact: boolean; href: Href }) {
  const { text } = useStreamLocale()
  const other = table ? text("Ảnh tướng", "Portraits") : text("Bảng số", "Table")
  return (
    <Tip label={other}>
      <Link replace className="tn-heroes-view" to={href({ table: !table })} aria-label={compact ? other : undefined}>
        <StreamIcon name={table ? "grid" : "table"} size={18} />
        {!compact && <span>{other}</span>}
      </Link>
    </Tip>
  )
}
