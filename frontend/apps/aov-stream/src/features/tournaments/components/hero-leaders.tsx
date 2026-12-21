import { useMemo } from "react"
import { Link } from "react-router"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { leaders } from "../../../lib/facts-model"
import type { HeroLine } from "../../../lib/hero-model"
import { leaderBrief, leaderFact, leaderTitle } from "../../../lib/leader-words"
import { statsHref } from "../../../lib/statistics-routes"
import { FactWords } from "./fact-words"
import { HeroPortrait } from "./hero-portrait"
import type { StatsData } from "./stats-data"
import "./hero-leaders.css"

/** Fewer games than this have nobody lead them. */
const LEAST_GAMES = 3

/**
 * The heroes a competition is led by, as one line of three over the grid of lanes: each a small face, what it leads,
 * its name and one short figure, the whole fact said when the figure is pointed at. On a phone the three stand one
 * under the other.
 */
export function HeroLeaders({ data, lines }: { data: StatsData; lines: HeroLine[] }) {
  const { text, languageTag } = useStreamLocale()
  const { counted } = data
  const { games } = counted
  const shown = useMemo(() => leaders(data.records.values(), games), [data.records, games])
  if (!shown.length || games < LEAST_GAMES) return null
  return (
    <ul className="tn-leaders">
      {shown.map((leader) => {
        const { hero } = leader.line
        const title = leaderTitle(leader, lines, counted, text)
        const fact = leaderFact(leader, counted, text, languageTag).replaceAll("*", "")
        return (
          <li key={leader.kind}>
            <Link
              className="tn-leader"
              to={statsHref(data.view.id, { hero, scope: data.period?.key })}
              aria-label={`${title}: ${hero.name}, ${fact}`}
            >
              <HeroPortrait hero={hero} />
              <span className="tn-leader-name">
                <small>{title}</small>
                <strong>{hero.name}</strong>
              </span>
              <Tip label={hero.name} line={fact}>
                <span className="tn-leader-figure">
                  <FactWords words={leaderBrief(leader, counted, text, languageTag)} />
                </span>
              </Tip>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
