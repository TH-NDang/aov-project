import { useMemo, type ReactNode } from "react"
import { Link } from "react-router"
import type { Lane } from "@aov/community-contracts"
import { BanSign } from "@aov/ui/components/draft-marks"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { laneHeroes, type LaneHero } from "../../../lib/facts-model"
import { gamesText, laneName, shownText } from "../../../lib/feed-words"
import { sortLines, type HeroLine } from "../../../lib/hero-model"
import { heroesHref, playsLane, wonShare } from "../../../lib/heroes-view"
import { statsHref } from "../../../lib/statistics-routes"
import { LANES } from "../../../lib/tournament-model"
import { HeroGlanced } from "./hero-glances"
import { HeroPortrait } from "./hero-portrait"
import type { StatsData } from "./stats-data"
import "./hero-grid.css"

/** Heroes shown in the row of each lane, and in the row of bans. */
const PLAYED = 9
const BANNED = 10

/** A share won at least this high is drawn in the colour of a win, at most `LOW` in that of a loss. */
const HIGH = 0.55
const LOW = 0.45

type Say = (vi: string, en: string) => string

/**
 * A share won, or the games won where there are too few for a share. Where the row names its lines in front, the share
 * stands alone; on a phone, which has no room in front, it carries its word.
 */
function wonWords(item: LaneHero, named: boolean, text: Say) {
  const share = wonShare(item)
  if (share) return named ? share : text(`${share} thắng`, `${share} won`)
  return text(`thắng ${item.wins}`, `won ${item.wins}`)
}

/** Whether a share won is high or low enough to colour. */
function wonTone({ wins, losses }: LaneHero) {
  const rate = wins / Math.max(1, wins + losses)
  return rate >= HIGH ? "good" : rate <= LOW ? "bad" : undefined
}

/**
 * One hero of a lane: its face and name, which lead to its page, then its games there and the share it won, which lead
 * to those games.
 */
function LaneTile({ data, lane, item, named }: { data: StatsData; lane: Lane; item: LaneHero; named: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const { hero, games, wins } = item
  const scope = data.period?.key
  const played = gamesText(games, text, languageTag)
  const won = text(`thắng ${wins.toLocaleString(languageTag)}`, `won ${wins.toLocaleString(languageTag)}`)
  return (
    <li className="tn-hero-tile">
      <HeroGlanced hero={hero}>
        <Link className="tn-hero-tile-who" to={statsHref(data.view.id, { hero, scope })}>
          <HeroPortrait hero={hero} />
          <span>{hero.name}</span>
        </Link>
      </HeroGlanced>
      <Tip label={`${hero.name}, ${laneName(lane, text)}`} line={`${played}, ${won}`}>
        <Link
          className="tn-hero-tile-figures"
          to={statsHref(data.view.id, { question: { pick: [hero], lane }, scope })}
        >
          <span>{named ? games.toLocaleString(languageTag) : played}</span>
          <span data-tone={wonTone(item)}>{wonWords(item, named, text)}</span>
        </Link>
      </Tip>
    </li>
  )
}

/**
 * The head of a row: its name level with the faces, then, where there is room in front, the names of the lines under
 * them, each level with its line, so the figures in the row stand without words.
 */
function RowHead({ title, lines }: { title: ReactNode; lines: string[] }) {
  return (
    <div className="tn-hero-grid-head">
      <h3 className="tn-hero-grid-lane">{title}</h3>
      {lines.map((line) => (
        <span key={line} className="tn-hero-grid-line">
          {line}
        </span>
      ))}
    </div>
  )
}

/** One lane: its name, then its heroes played most, and the way to all of them. */
function LaneRow({ data, lane, heroes, all }: { data: StatsData; lane: Lane; heroes: LaneHero[]; all: number }) {
  const { text } = useStreamLocale()
  const named = usePageLayout() !== "compact"
  const rest = all - heroes.length
  return (
    <li className="tn-hero-grid-row">
      <RowHead
        title={
          <>
            <HeroLaneIcon lane={lane} size={18} />
            {laneName(lane, text)}
          </>
        }
        lines={named ? [text("Số ván", "Games"), text("Tỷ lệ thắng", "Win rate")] : []}
      />
      <ol>
        {heroes.map((item) => (
          <LaneTile key={item.hero.key} data={data} lane={lane} item={item} named={named} />
        ))}
        {rest > 0 && (
          <li className="tn-hero-tile">
            <Link className="tn-hero-tile-more" to={heroesHref(data.view.id, { lane }, data.period?.key)}>
              <b>+{rest}</b>
              <span>{text("tướng", "heroes")}</span>
            </Link>
          </li>
        )}
      </ol>
    </li>
  )
}

/** The heroes banned most: each its face and name, and the games it was banned in, all leading to those games. */
function BanRow({ data, banned }: { data: StatsData; banned: HeroLine[] }) {
  const { text, languageTag } = useStreamLocale()
  const named = usePageLayout() !== "compact"
  const only = shownText(data.counted, text)
  const shown = gamesText(data.counted.shown, text, languageTag)
  return (
    <li className="tn-hero-grid-row">
      <RowHead
        title={
          <>
            <BanSign />
            <span>
              {text("Bị cấm", "Banned")}
              {only && <small>{text(`trong ${shown}${only}`, `in ${shown}${only}`)}</small>}
            </span>
          </>
        }
        lines={named ? [text("Số ván bị cấm", "Games banned")] : []}
      />
      <ol>
        {banned.map(({ hero, bans }) => {
          const count = gamesText(bans, text, languageTag)
          const to = statsHref(data.view.id, { hero, list: "bans", scope: data.period?.key })
          return (
            <li key={hero.key} className="tn-hero-tile">
              <HeroGlanced hero={hero}>
                <Link className="tn-hero-tile-who" to={to}>
                  <HeroPortrait hero={hero} />
                  <span>{hero.name}</span>
                </Link>
              </HeroGlanced>
              <Tip label={hero.name} line={text(`Bị cấm ${count}`, `Banned in ${count}`)}>
                <Link className="tn-hero-tile-figures" data-ban="" to={to}>
                  <span>{named ? bans.toLocaleString(languageTag) : count}</span>
                </Link>
              </Tip>
            </li>
          )
        })}
      </ol>
    </li>
  )
}

/**
 * The heroes as a grid of faces, one row a lane and the last the heroes banned most. Under each face its games in that
 * lane and the share it won, in words, so no number stands alone; on a phone each row slides sideways.
 */
export function HeroGrid({ data, lines }: { data: StatsData; lines: HeroLine[] }) {
  const { games } = data.counted
  const { lanes, banned } = useMemo(() => {
    const byLane = laneHeroes(data.records.values())
    return {
      lanes: LANES.flatMap((lane) => {
        const heroes = byLane.get(lane) ?? []
        return heroes.length ? [{ lane, heroes, all: lines.filter((line) => playsLane(line, lane)).length }] : []
      }),
      banned: sortLines(
        lines.filter((line) => line.bans > 0),
        "bans",
        games,
      ).slice(0, BANNED),
    }
  }, [data.records, lines, games])
  if (!lanes.length && !banned.length) return null
  return (
    <ol className="tn-hero-grid">
      {lanes.map(({ lane, heroes, all }) => (
        <LaneRow key={lane} data={data} lane={lane} heroes={heroes.slice(0, PLAYED)} all={all} />
      ))}
      {banned.length > 0 && <BanRow data={data} banned={banned} />}
    </ol>
  )
}
