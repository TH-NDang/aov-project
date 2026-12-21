import { useDeferredValue } from "react"
import { useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { MoreLink } from "../../../components/fold-button"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import { enoughPicks, heroMates, type HeroMate, type HeroRecord, type Relation } from "../../../lib/hero-model"
import { namedLike } from "../../../lib/heroes-view"
import { mateRows, type HeroWing, type MateOrder } from "../../../lib/hero-page-model"
import { withParam } from "../../../lib/params"
import { ENOUGH_FOR_SHARE, shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { useEntryState } from "../../../lib/use-entry-state"
import { ChoiceTrack } from "./choice-track"
import { FigureCell, FigureTable, wonTone } from "./figure-table"
import { HeroPortrait } from "./hero-portrait"
import { ChoiceMenu } from "./choice-menu"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./hero-wings.css"

type Wing = "with" | "against"

/** Heroes of a wing before the reader asks for the rest, on a page of their own. */
const SHOWN = 6

type ListProps = {
  data: StatsData
  hero: HeroRecord["hero"]
  relation: Relation
  by: MateOrder
  mates: HeroMate[]
}

/** A hero met: the games both were in, and the share the hero won with the record under it; each opens those games. */
function MateRow({ data, hero, relation, mate }: Omit<ListProps, "mates" | "by"> & { mate: HeroMate }) {
  const { text, languageTag } = useStreamLocale()
  const { wins, losses, games } = mate
  const question =
    relation === "with"
      ? { pick: [hero, mate.hero] }
      : { pick: [hero], vs: [mate.hero], duel: relation === "lane" || undefined }
  const to = statsHref(data.view.id, { question, scope: data.period?.key })
  const number = (value: number) => value.toLocaleString(languageTag)
  const count = gamesText(games.length, text, languageTag)
  const record = text(`thắng ${number(wins)}, thua ${number(losses)}`, `won ${number(wins)}, lost ${number(losses)}`)
  const decided = wins + losses
  return (
    <tr>
      <th scope="row">
        <span className="tn-wings-who">
          <HeroPortrait hero={mate.hero} />
          <b>{mate.hero.name}</b>
        </span>
      </th>
      <FigureCell
        figure={{
          main: number(games.length),
          said:
            relation === "with"
              ? text(
                  `${hero.name} cùng đội với ${mate.hero.name}: ${count}`,
                  `${hero.name} beside ${mate.hero.name}: ${count}`,
                )
              : text(
                  `${hero.name} gặp ${mate.hero.name}: ${count}`,
                  `${hero.name} against ${mate.hero.name}: ${count}`,
                ),
          to,
        }}
      />
      <FigureCell
        figure={{
          main: decided >= ENOUGH_FOR_SHARE ? shareText(wins, decided) : "–",
          under: record,
          tone: decided >= ENOUGH_FOR_SHARE ? wonTone(wins, losses) : undefined,
          said: `${hero.name}, ${mate.hero.name}: ${record}`,
          to,
        }}
      />
    </tr>
  )
}

/** The heroes of one wing: the first few and the way to the rest on a page of their own; there, `all` of them. */
function MateList({ data, hero, relation, by, mates, all = false }: ListProps & { all?: boolean }) {
  const { text } = useStreamLocale()
  const enough = enoughPicks(data.feed.games.length)
  const { ranked, few } = mateRows(mates, by, enough)
  // One row more than fits is shown rather than left behind a line of its own.
  const limit = all || mates.length <= SHOWN + 1 ? mates.length : SHOWN
  const first = ranked.slice(0, limit)
  const after = few.slice(0, Math.max(0, limit - ranked.length))
  const left = mates.length - first.length - after.length
  const unit = (count: number) => text(`${count} tướng`, `${count} ${count === 1 ? "hero" : "heroes"}`)
  const page = statsHref(data.view.id, {
    hero,
    list: relation === "with" ? "with" : "against",
    scope: data.period?.key,
  })
  // The opponents of the hero's own lane stay narrowed so on their page.
  const whole = relation === "lane" ? `${page}&rel=lane` : page
  const row = (mate: HeroMate) => (
    <MateRow key={mate.hero.key} data={data} hero={hero} relation={relation} mate={mate} />
  )
  return (
    <div className="tn-wings-list">
      <FigureTable
        label={
          relation === "with" ? text("Tướng cùng đội", "Heroes beside it") : text("Tướng đối thủ", "Heroes against it")
        }
        first={text("Tướng", "Hero")}
        heads={[
          {
            key: "games",
            name: text("Số ván", "Games"),
            counts:
              relation === "with"
                ? text(`Số ván cùng đội với ${hero.name}`, `Games beside ${hero.name}`)
                : text(`Số ván gặp ${hero.name}`, `Games against ${hero.name}`),
          },
          {
            key: "won",
            name: text(`${hero.name} thắng`, `${hero.name} won`),
            counts: text(`Tỷ lệ ${hero.name} thắng trong các ván đó`, `The share of those games ${hero.name} won`),
          },
        ]}
      >
        {first.map(row)}
        {after.length > 0 && (
          <tr className="tn-wings-few">
            <th colSpan={3}>
              {text(`Dưới ${enough} ván, chưa đủ để so`, `Under ${enough} games, too few to compare`)}
            </th>
          </tr>
        )}
        {after.map(row)}
      </FigureTable>
      {left > 0 && <MoreLink to={whole} more={text(`Xem thêm ${unit(left)}`, `Show ${unit(left)} more`)} />}
    </div>
  )
}

/** What orders a wing, where an order by results would order something. */
function useWingOrders(data: StatsData, everyone: HeroMate[]) {
  const { text } = useStreamLocale()
  const [order, setOrder] = useEntryState<MateOrder>("wing order", "games")
  const enough = enoughPicks(data.feed.games.length)
  const ordered = everyone.filter(({ games }) => games.length >= enough).length > 1
  const orderNames = { games: text("Nhiều ván", "Most games"), won: text("Tỷ lệ thắng", "Win rate") }
  const menu = ordered && (
    <ChoiceMenu
      title={text("Xếp theo", "Order by")}
      value={order}
      choices={(["games", "won"] as const).map((key) => ({ key, name: orderNames[key] }))}
      onChoose={setOrder}
    >
      <button type="button" className="tn-wings-order">
        <span>{text("Xếp theo", "Order by")}</span>
        {orderNames[order]}
        <StreamIcon name="chevronDown" size={14} />
      </button>
    </ChoiceMenu>
  )
  return { by: ordered ? order : ("games" as const), menu }
}

/** The chip that narrows the opponents to those of the hero's own lane, and whether it is on. */
function useLaneOnly(rivals: HeroMate[]) {
  const { text } = useStreamLocale()
  const [params, setParams] = useSearchParams()
  // Where no lane is recorded there are no opponents of the same lane to choose.
  const lane = params.get("rel") === "lane" && rivals.length > 0
  const chip = rivals.length > 0 && (
    <button
      type="button"
      className="tn-wings-lane"
      aria-pressed={lane}
      onClick={() => setParams((current) => withParam(current, "rel", lane ? null : "lane"), { replace: true })}
    >
      <StreamIcon name={lane ? "check" : "plus"} size={14} />
      {text("Chỉ cùng đường", "Same lane only")}
    </button>
  )
  return { lane, chip }
}

/**
 * Every hero of one wing on a page of its own, which the first rows of the wing lead to: a field finds one by its name,
 * the order and, against it, the lane narrow them.
 */
export function HeroWingPage({ data, record, wing }: { data: StatsData; record: HeroRecord; wing: HeroWing }) {
  const { text } = useStreamLocale()
  const [q, setQ] = useEntryState<string>(`wing search:${wing}`, "")
  const search = useDeferredValue(q.trim())
  const { hero } = record
  const rivals = heroMates(record, "lane")
  const { lane, chip } = useLaneOnly(rivals)
  const all = wing === "against" && lane ? rivals : heroMates(record, wing)
  const { by, menu } = useWingOrders(data, [...heroMates(record, "with"), ...heroMates(record, "against")])
  const found = namedLike(all, search)
  return (
    <section
      className="tn-wing-page"
      aria-label={wing === "with" ? text("Cùng đội", "Same team") : text("Đối thủ", "Opponents")}
    >
      <div className="tn-wing-page-bar">
        <label className="tn-wing-page-search">
          <StreamIcon name="search" size={16} />
          <input
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder={text("Tìm tướng", "Find a hero")}
            aria-label={text("Tìm tướng", "Find a hero")}
          />
        </label>
        {wing === "against" && chip}
        {menu}
      </div>
      {found.length ? (
        <MateList
          data={data}
          hero={hero}
          relation={wing === "against" && lane ? "lane" : wing}
          by={by}
          mates={found}
          all
        />
      ) : (
        <p className="tn-wing-page-none">
          {text(`Không có tướng nào tên “${search}”`, `No hero is called “${search}”`)}
        </p>
      )}
    </section>
  )
}

/**
 * Who stood beside a hero and who stood against it, as two wings with the hero between them: each row the games the two
 * were both in, those the hero won first. On a phone the wings are one list with a choice between them.
 */
export function HeroWings({ data, record }: { data: StatsData; record: HeroRecord }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [wing, setWing] = useEntryState<Wing>("wing", "against")
  const { hero } = record
  const mates = { with: heroMates(record, "with"), against: heroMates(record, "against") }
  const rivals = heroMates(record, "lane")
  const everyone = [...mates.with, ...mates.against]
  const { by, menu: orders } = useWingOrders(data, everyone)
  const { lane, chip: whom } = useLaneOnly(rivals)
  if (!everyone.length) return null
  const list = (of: Wing) => (
    <MateList
      data={data}
      hero={hero}
      relation={of === "against" && lane ? "lane" : of}
      by={by}
      mates={of === "against" && lane ? rivals : mates[of]}
    />
  )
  const names = { with: text("Cùng đội", "Same team"), against: text("Đối thủ", "Opponents") }
  return (
    <Section id="hero-wings" title={text("Đi cùng ai, gặp ai", "With whom, against whom")} control={!compact && orders}>
      {compact ? (
        <>
          <ChoiceTrack
            label={text("Những tướng nào", "Which heroes")}
            fill="compact"
            value={wing}
            choices={(["with", "against"] as const).map((key) => ({ key, name: names[key] }))}
            onChoose={setWing}
          />
          <div className="tn-wings-orders">
            {orders}
            {wing === "against" && whom}
          </div>
          {list(wing)}
        </>
      ) : (
        <div className="tn-wings">
          <div className="tn-wings-side" data-wing="with">
            <div className="tn-wings-head">
              <h3>{names.with}</h3>
            </div>
            {list("with")}
          </div>
          <div className="tn-wings-side" data-wing="against">
            <div className="tn-wings-head">
              <h3>{names.against}</h3>
              {whom}
            </div>
            {list("against")}
          </div>
        </div>
      )}
    </Section>
  )
}
