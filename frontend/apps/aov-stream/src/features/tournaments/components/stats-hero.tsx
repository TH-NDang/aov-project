import { useMemo } from "react"
import type { Step } from "../../../components/place-trail"
import { useStreamLocale } from "../../../components/stream-locale"
import { draftShape, orderKnown } from "../../../lib/draft-shape"
import { gamesText } from "../../../lib/feed-words"
import { heroLines, type HeroLine, type HeroRecord } from "../../../lib/hero-model"
import {
  heroColumns,
  heroFate,
  heroList,
  heroStaff,
  heroWing,
  seasonColumns,
  tellsDraft,
  tellsSeason,
  type HeroFate,
  type HeroList,
} from "../../../lib/hero-page-model"
import { beside } from "../../../lib/neighbours"
import { statsHref, type StatsPlace } from "../../../lib/statistics-routes"
import { useGameOrder } from "../../../lib/use-game-order"
import { HeroBuildsPart } from "./hero-builds"
import { HeroHead } from "./hero-head"
import { HeroLists } from "./hero-lists"
import { HeroNumbers } from "./hero-numbers"
import { HeroTeams } from "./hero-teams"
import { HeroTurnGrid } from "./hero-turn-grid"
import { HeroWeeks } from "./hero-weeks"
import { HeroWingPage, HeroWings } from "./hero-wings"
import type { StatsData } from "./stats-data"
import { StatsWhole } from "./stats-whole"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import "./stats-hero.css"

type Props = { data: StatsData; record: HeroRecord; place: StatsPlace }

/** The heroes before and after this one in the order of their list, which the hero's panel steps to; none without one. */
export function useHeroSteps(data: StatsData, record: HeroRecord | null, place: StatsPlace) {
  const { order: sort } = useGameOrder()
  const games = data.feed.games.length
  const scope = data.period?.key
  const lines = useMemo(() => heroLines(data.records, games), [data.records, games])
  const near = beside(lines, record ? lines.findIndex((line) => line.hero.key === record.hero.key) : -1)
  const step = (line: HeroLine | null): Step | null => {
    if (!line) return null
    const list = heroList(place.list, line)
    return {
      to: statsHref(data.view.id, {
        hero: line.hero,
        list: list ?? heroWing(place.list),
        scope,
        sort: list ? sort : undefined,
      }),
      name: line.hero.name,
    }
  }
  return { before: step(near.before), after: step(near.after) }
}

/** The name of a hero's panel: the hero, or the games it was picked or banned in where those are listed. */
export function heroTitle(
  name: string,
  fate: HeroFate,
  list: HeroList | null,
  games: (count: number) => string,
  text: (vi: string, en: string) => string,
) {
  if (list === "picks")
    return text(`${games(fate.picks)} ${name} được chọn`, `${games(fate.picks)} with ${name} picked`)
  if (list === "bans") return text(`${games(fate.bans)} ${name} bị cấm`, `${games(fate.bans)} with ${name} banned`)
  return name
}

/** What the games of the hero add up to. */
function Analysis({ data, record, fate }: Omit<Props, "place"> & { fate: HeroFate }) {
  const { feed } = data
  const { hero } = record
  const shape = useMemo(() => draftShape(feed.games), [feed])
  const season = useMemo(() => seasonColumns(feed), [feed])
  const columns = useMemo(() => heroColumns(season, record), [season, record])
  const staff = useMemo(
    () => (orderKnown(shape, feed.games.length) ? heroStaff(feed.games, shape, hero) : []),
    [feed, shape, hero],
  )
  const weeks = tellsSeason(columns)
  const turns = shape && tellsDraft(staff) ? shape : null
  const teams = <HeroTeams data={data} record={record} />
  return (
    <div className="tn-hh-analysis">
      {fate.picks > 0 && teams}
      {fate.picks > 0 && <HeroNumbers data={data} hero={hero} />}
      <HeroWings data={data} record={record} />
      {(weeks || turns || !fate.picks) && (
        <div className="tn-hh-times">
          {fate.picks === 0 && teams}
          {weeks && <HeroWeeks data={data} hero={hero} columns={columns} />}
          {turns && <HeroTurnGrid data={data} hero={hero} acts={turns.acts} staff={staff} />}
        </div>
      )}
      <HeroBuildsPart key={hero.key} data={data} record={record} />
    </div>
  )
}

/**
 * One hero in the games counted, in its panel over the statistics: what became of it, then who played and banned it,
 * beside whom, against whom and when; or the games it was picked or banned in, which its numbers open.
 */
export function StatsHero({ data, record, place }: Props) {
  const { text, languageTag } = useStreamLocale()
  const fate = heroFate(record, data.counted)
  const list = heroList(place.list, fate)
  const wing = fate.picks > 0 ? heroWing(place.list) : null
  const { name } = record.hero
  const competition = data.view.content.tournament.name
  const title = heroTitle(name, fate, list, (count) => gamesText(count, text, languageTag), text)
  return (
    <div className="tn-hh-page">
      <title>{`${title}, ${competition} — ${STREAM_SITE_NAME}`}</title>
      <HeroHead data={data} record={record} fate={fate} />
      {list ? (
        <HeroLists data={data} record={record} list={list} />
      ) : wing ? (
        <HeroWingPage data={data} record={record} wing={wing} />
      ) : fate.present > 0 ? (
        <Analysis data={data} record={record} fate={fate} />
      ) : (
        data.period && <StatsWhole to={statsHref(data.view.id, { hero: record.hero })} name={name} />
      )}
    </div>
  )
}
