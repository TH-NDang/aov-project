import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react"
import { Link } from "react-router"
import type { Lane } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { gamesText } from "../../../lib/feed-words"
import { enoughPicks, sortLines, type HeroLine, type HeroOrder } from "../../../lib/hero-model"
import { hasTiers, heroTier, tierHelp } from "../../../lib/hero-tiers"
import { fewPicksTitle, ORDER_WORDS, type HeroesView } from "../../../lib/heroes-view"
import { LANE_WORDS } from "../../../lib/question-words"
import { statsHref } from "../../../lib/statistics-routes"
import { useKeptRows } from "../../../lib/use-kept-rows"
import type { Figure } from "./figure-table"
import { DID, HEADS, WANTED, figures, heroMvps, type Column } from "./hero-figures"
import { HeroGlanced } from "./hero-glances"
import { HeroPortrait } from "./hero-portrait"
import { HeroTierTip } from "./hero-tier-tip"
import { useSideways } from "./sideways-strip"
import type { StatsData } from "./stats-data"
import "./hero-board.css"

/** Heroes listed before the reader scrolls for more. */
const HEROES = 40

/** The order a column sets when its head is pressed. */
const ORDERS: Partial<Record<Column, HeroOrder>> = { presence: "presence", picks: "picks", bans: "bans", wins: "wins" }

/** A figure over the words that say what it counts; it opens the games it counts where there are some. */
function Cell({ column, figure, first }: { column: Column; figure: Figure; first?: boolean }) {
  const { main, under, tone: shade, said, to } = figure
  const body = (
    <>
      <b>{main}</b>
      {under && <small>{under}</small>}
    </>
  )
  return (
    <td data-column={column} data-tone={shade} data-first={first || undefined}>
      <Tip label={said}>
        {to ? (
          <Link className="tn-hb-figure" to={to} aria-label={said}>
            {body}
          </Link>
        ) : (
          <span className="tn-hb-figure" tabIndex={0} aria-label={said}>
            {body}
          </span>
        )}
      </Tip>
    </td>
  )
}

function Head({ column, view, href, first }: { column: Column; view: HeroesView; href: Href; first?: boolean }) {
  const { text } = useStreamLocale()
  const { name, counts } = HEADS[column]
  const by = ORDERS[column]
  const label = text(...name)
  return (
    <th
      scope="col"
      data-column={column}
      data-first={first || undefined}
      aria-sort={by ? (by === view.by ? "descending" : "none") : undefined}
    >
      <Tip label={text(...counts)}>
        {by && href ? (
          <Link replace to={href({ by })}>
            {label}
          </Link>
        ) : (
          <span tabIndex={0}>{label}</span>
        )}
      </Tip>
    </th>
  )
}

/** The head of the tiers, which orders the list from T0 down. */
function TierColumn({ view, href }: { view: HeroesView; href: Href }) {
  const { text } = useStreamLocale()
  return (
    <th scope="col" className="tn-hb-tier" aria-sort={view.by === "tier" ? "descending" : "none"}>
      <Tip label={text(...ORDER_WORDS.tier.counts)} line={tierHelp(text)}>
        {href ? (
          <Link replace to={href({ by: "tier" })}>
            Tier
          </Link>
        ) : (
          <span tabIndex={0}>Tier</span>
        )}
      </Tip>
    </th>
  )
}

type Href = ((next: Partial<HeroesView>) => string) | null

/** The games a hero was played in one lane. */
const laneGames = ({ lanes }: HeroLine, lane: Lane) => lanes.find((item) => item.lane === lane)?.games ?? 0

function Row({
  data,
  line,
  place,
  columns,
  mvps,
  lane,
  marked,
  tiers,
}: {
  data: StatsData
  line: HeroLine
  place: number
  /** Whether the heroes have tiers, in a column of their own after the names. */
  tiers: boolean
  columns: Column[]
  mvps: number
  lane: Lane | null
  marked: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const { hero } = line
  const tier = tiers ? heroTier(line, data.counted) : undefined
  const narrow = usePageLayout() === "compact"
  const told = figures(data, line, mvps, narrow, text, languageTag)
  const to = statsHref(data.view.id, { hero, scope: data.period?.key })
  return (
    <tr data-hero={hero.key} data-marked={marked || undefined}>
      <td className="tn-hb-place">{place}</td>
      {narrow && (
        // The face has a column of its own, the one that stays while the rest, its place too, slides.
        <td className="tn-hb-face">
          <Link className="tn-hb-hero" to={to} tabIndex={-1} aria-hidden="true">
            <HeroPortrait hero={hero} />
          </Link>
        </td>
      )}
      <th scope="row">
        <HeroGlanced hero={hero}>
          <Link className="tn-hb-hero" to={to}>
            {!narrow && <HeroPortrait hero={hero} />}
            <span>
              <b>{hero.name}</b>
              {lane ? (
                <small>
                  <HeroLaneIcon lane={lane} size={12} />
                  {gamesText(laneGames(line, lane), text, languageTag)}
                  {!narrow && ` ${text(...LANE_WORDS[lane])}`}
                </small>
              ) : (
                <small>
                  {line.lanes.slice(0, 3).map((item) => (
                    <HeroLaneIcon key={item.lane} lane={item.lane} size={12} />
                  ))}
                </small>
              )}
            </span>
          </Link>
        </HeroGlanced>
      </th>
      {tier !== undefined && (
        <td className="tn-hb-tier">{tier && <HeroTierTip reading={tier} size={narrow ? 20 : 22} />}</td>
      )}
      {columns.map((column) => (
        <Cell key={column} column={column} figure={told[column]} first={column === "wins"} />
      ))}
    </tr>
  )
}

/** The width of the columns where the table slides sideways under a head that stays in view. */
const NARROW = { place: 26, face: 46, hero: 100, tier: 44, figure: 72 }

/**
 * Where the table is wider than its room: the head in a strip of its own that follows the body sideways, so it can
 * stay in view as the list scrolls down, and a body that slides sideways under the faces of the heroes, which stay.
 */
function useFollowedHead(body: RefObject<HTMLDivElement | null>, head: RefObject<HTMLDivElement | null>, on: boolean) {
  useSideways(body, on)
  useEffect(() => {
    const [from, to] = [body.current, head.current]
    if (!on || !from || !to) return
    const follow = () => {
      to.scrollLeft = from.scrollLeft
    }
    follow()
    from.addEventListener("scroll", follow, { passive: true })
    return () => from.removeEventListener("scroll", follow)
  }, [body, head, on])
}

/**
 * Every hero in one table: how much the teams wanted it in the draft (seen, picked, banned), then how it did once
 * picked (win rate, by side, MVP). Each cell is a figure with the words under it that say what it counts; a head orders
 * the list by its column. The line pointed at, or last touched, is lit across, so its figures read as one line even while
 * the table slides sideways on a phone.
 */
export function HeroBoard({
  data,
  lines,
  view,
  name,
  href,
}: {
  data: StatsData
  lines: HeroLine[]
  view: HeroesView
  name: string
  href: Href
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const games = data.feed.games.length
  const { shown } = data.counted
  const sorted = useMemo(() => sortLines(lines, view.by, games, shown), [lines, view.by, games, shown])
  const mvps = useMemo(() => heroMvps(data.feed.games), [data.feed.games])
  const { rows, loader } = useKeptRows(sorted, name, HEROES)
  const [marked, mark] = useState<string | null>(null)
  const body = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  useFollowedHead(body, head, compact)
  const bans = shown > 0
  const tiers = hasTiers(data.counted)
  const wanted = WANTED.filter((column) => bans || column === "picks")
  const did = DID.filter((column) => column !== "mvp" || mvps.size > 0)
  const columns: Column[] = [...wanted, ...did]
  const enough = (line: HeroLine) => view.by !== "wins" || line.picks >= enoughPicks(games)
  const few = rows.filter((line) => !enough(line))
  const kept = rows.filter(enough)
  const row = (line: HeroLine, at: number) => (
    <Row
      key={line.hero.key}
      data={data}
      line={line}
      place={at + 1}
      columns={columns}
      mvps={mvps.get(line.hero.key) ?? 0}
      lane={view.lane}
      marked={marked === line.hero.key}
      tiers={tiers}
    />
  )
  // A finger lights the line it lands on, and the line stays lit while the table slides under it.
  const touch = (event: PointerEvent<HTMLTableElement>) => {
    if (event.pointerType === "mouse") return
    const key = (event.target as Element).closest<HTMLElement>("tr[data-hero]")?.dataset.hero
    if (key) mark(key)
  }
  const width = compact
    ? NARROW.place + NARROW.face + NARROW.hero + (tiers ? NARROW.tier : 0) + columns.length * NARROW.figure
    : undefined
  const cols = compact && (
    <colgroup>
      <col style={{ width: NARROW.place }} />
      <col style={{ width: NARROW.face }} />
      <col style={{ width: NARROW.hero }} />
      {tiers && <col style={{ width: NARROW.tier }} />}
      {columns.map((column) => (
        <col key={column} style={{ width: NARROW.figure }} />
      ))}
    </colgroup>
  )
  // The columns before the figures: the place, the face where it stands alone, the name and the tier.
  const named = 2 + Number(compact) + Number(tiers)
  const heads = (
    <thead>
      <tr className="tn-hb-groups">
        <th colSpan={named} aria-hidden="true" />
        <th scope="colgroup" colSpan={wanted.length}>
          {compact ? text("Cấm chọn", "Draft") : text("Ưu tiên ở cấm chọn", "Wanted in the draft")}
        </th>
        <th scope="colgroup" colSpan={did.length} data-first="">
          {text("Kết quả khi được chọn", "Once picked")}
        </th>
      </tr>
      <tr>
        <th scope="col" className="tn-hb-place">
          #
        </th>
        {compact && <th className="tn-hb-face" aria-hidden="true" />}
        <th scope="col">{text("Tướng", "Hero")}</th>
        {tiers && <TierColumn view={view} href={compact ? null : href} />}
        {columns.map((column) => (
          <Head key={column} column={column} view={view} href={compact ? null : href} first={column === "wins"} />
        ))}
      </tr>
    </thead>
  )
  const label = text("Số liệu các tướng", "Heroes in numbers")
  const table = (
    <table
      className="tn-hb-table"
      style={width ? { width } : undefined}
      aria-label={label}
      onPointerDown={touch}
      onContextMenu={(event) => {
        // A long press lights its line; it does not open the browser's menu of the link under it.
        if (marked && compact) event.preventDefault()
      }}
    >
      {cols}
      {!compact && heads}
      <tbody>{kept.map(row)}</tbody>
      {few.length > 0 && (
        <tbody>
          <tr className="tn-hb-rest">
            <th scope="rowgroup" colSpan={columns.length + named}>
              {fewPicksTitle(data.counted, text)}
            </th>
          </tr>
          {few.map((line, at) => row(line, kept.length + at))}
        </tbody>
      )}
    </table>
  )
  return (
    <div className="tn-hb" data-narrow={compact || undefined}>
      {compact ? (
        <>
          <div className="tn-hb-head" ref={head} aria-hidden="true">
            <table className="tn-hb-table" style={{ width }}>
              {cols}
              {heads}
            </table>
          </div>
          <div className="tn-hb-body" ref={body}>
            {table}
          </div>
        </>
      ) : (
        table
      )}
      <InfiniteScroll
        query={loader}
        label={text("Đang tải thêm tướng", "Loading more heroes")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </div>
  )
}
