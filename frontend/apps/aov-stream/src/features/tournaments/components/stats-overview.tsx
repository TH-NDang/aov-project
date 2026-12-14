import { useMemo } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import { heroLines } from "../../../lib/hero-model"
import { heroesHref } from "../../../lib/heroes-view"
import { statsHref } from "../../../lib/statistics-routes"
import { FewGames } from "./fact-few"
import { HeroLeaders } from "./hero-leaders"
import { LaneStage } from "./lane-stage"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { StatsHighlights } from "./stats-highlights"
import { StatsBar } from "./stats-parts"
import { StatsTeams } from "./stats-teams"
import "./stats-overview.css"

/**
 * The statistics on one page, read from the top with no tabs to choose: what is counted with the way to find games by
 * their draft beside it, then the heroes that lead and those of each lane, with the way to every hero, then what the
 * games are remembered by (each fact a section), and the teams stage by stage last since they are the longest part.
 * Every hero, one hero, a team and the search open in a panel over the page.
 */
export function StatsOverview({ data }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const games = data.feed.games.length
  const lines = useMemo(() => heroLines(data.records, games), [data.records, games])
  const scope = data.period?.key
  return (
    <div className="tn-stats-overview">
      <StatsBar data={data}>
        <Link
          className="tn-stats-find"
          to={statsHref(data.view.id, { part: "games", scope })}
          title={text(
            `Lọc ${gamesText(games, text, languageTag)} theo tướng, đội và kết quả`,
            `Narrow ${gamesText(games, text, languageTag)} by hero, team and result`,
          )}
        >
          <StreamIcon name="search" size={16} />
          <span>{text("Tìm ván", "Find games")}</span>
        </Link>
      </StatsBar>
      {lines.length > 0 && (
        <Section
          title={text("Tướng", "Heroes")}
          control={
            <Link to={heroesHref(data.view.id, {}, scope)}>
              {text(`Cả ${lines.length} tướng`, `All ${lines.length} heroes`)}
              <StreamIcon name="chevronRight" size={15} />
            </Link>
          }
        >
          <div className="tn-stats-heroes">
            <HeroLeaders data={data} lines={lines} />
            <LaneStage data={data} />
            <FewGames games={games} />
          </div>
        </Section>
      )}
      <StatsHighlights data={data} />
      <StatsTeams data={data} />
    </div>
  )
}
