import { useMemo } from "react"
import { Link } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Stage } from "../../../components/stage"
import { useStreamLocale } from "../../../components/stream-locale"
import { leaders } from "../../../lib/facts-model"
import { lineFate, type HeroLine } from "../../../lib/hero-model"
import { leaderBrief, leaderFact, leaderTitle } from "../../../lib/leader-words"
import { statsHref } from "../../../lib/statistics-routes"
import { FactWords } from "./fact-words"
import { FateBar } from "./fate-bar"
import { HeroPortrait } from "./hero-portrait"
import type { StatsData } from "./stats-data"
import { Tip } from "../../../components/stream-tip"
import { wonShare } from "../../../lib/heroes-view"
import type { Leader } from "../../../lib/facts-model"
import type { Counted } from "../../../lib/game-feed"
import "./hero-leaders.css"

const ENDS = ["left", "center", "right"] as const

/** What a leader leads by as one large figure and the words under it. */
function leaderFigure(
  { kind, line }: Leader,
  { shown }: Counted,
  text: (vi: string, en: string) => string,
  languageTag: string,
) {
  const figure = (value: number) => value.toLocaleString(languageTag)
  if (kind === "PRESENT")
    return { value: `${Math.round((100 * line.seen) / Math.max(1, shown))}%`, unit: text("có mặt", "seen") }
  if (kind === "PICKED") return { value: figure(line.picks), unit: text("ván được chọn", "games picked") }
  if (kind === "BANNED") return { value: figure(line.bans), unit: text("ván bị cấm", "games banned") }
  // Too few games for a share are told as they ended.
  return { value: wonShare(line) ?? `${figure(line.wins)}–${figure(line.losses)}`, unit: text("thắng", "won") }
}

/** Fewer games than this have nobody lead them. */
const LEAST_GAMES = 3

/**
 * The heroes a competition is led by, on one stage lit by their pictures: each with what it leads by as one large
 * figure, the whole fact said when it is pointed at. On a phone the three stand side by side, each with one short
 * figure; the whole fact is read out with its name.
 */
export function HeroLeaders({ data, lines }: { data: StatsData; lines: HeroLine[] }) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { counted } = data
  const { games } = counted
  const shown = useMemo(() => leaders(data.records.values(), games), [data.records, games])
  if (!shown.length || games < LEAST_GAMES) return null
  return (
    <Stage
      tint={data.view.content.tournament.name}
      lights={shown.map(({ line }, at) => ({ src: line.hero.iconUrl, at: ENDS[at]! }))}
      shaded
      className="tn-leaders"
    >
      {shown.map((leader) => {
        const { hero } = leader.line
        const title = leaderTitle(leader, lines, counted, text)
        const fact = leaderFact(leader, counted, text, languageTag)
        const figure = leaderFigure(leader, counted, text, languageTag)
        return (
          <Link
            key={leader.kind}
            className="tn-leader"
            to={statsHref(data.view.id, { hero, scope: data.period?.key })}
            aria-label={`${title}: ${hero.name}, ${fact.replaceAll("*", "")}`}
          >
            <HeroPortrait hero={hero} />
            <span className="tn-leader-name">
              <span>{title}</span>
              <strong>{hero.name}</strong>
            </span>
            {compact ? (
              <span className="tn-leader-fact">
                <span>
                  <FactWords words={leaderBrief(leader, counted, text, languageTag)} />
                </span>
                <FateBar fate={lineFate(leader.line, counted)} />
              </span>
            ) : (
              <>
                <Tip label={hero.name} line={fact.replaceAll("*", "")}>
                  <span className="tn-leader-figure">
                    <b>{figure.value}</b>
                    <small>{figure.unit}</small>
                  </span>
                </Tip>
                <span className="tn-leader-bar">
                  <FateBar fate={lineFate(leader.line, counted)} />
                </span>
              </>
            )}
          </Link>
        )
      })}
    </Stage>
  )
}
