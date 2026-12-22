import { useMemo } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { heroLines } from "../../../lib/hero-model"
import { heroesHref } from "../../../lib/heroes-view"
import { FewGames } from "./fact-few"
import { HeroGrid } from "./hero-grid"
import { HeroLeaders } from "./hero-leaders"
import type { StatsData } from "./stats-data"
import { gamesTell, StatsHighlights } from "./stats-highlights"
import { StatsGroup } from "./stats-group"
import { StatsTeams } from "./stats-teams"
import { StatsPlayers } from "./stats-players"
import { STATS_PLACES, StatsSummary } from "./stats-summary"
import "./stats-overview.css"

/**
 * The statistics of the whole competition on one page, read from the top with no tabs to choose: a summary in a few
 * figures with the way to find games by their draft beside it, then the groups, each thing told standing with its kind. The heroes: those that lead and
 * those of each lane, with the way to every hero, then what they are remembered by. The games: their sides, their
 * lengths, the series turned around. The teams stage by stage with the players named best most often, last since they
 * are the longest part. Every hero, one hero, a team and the search open in a panel over the page.
 */
export function StatsOverview({ data }: { data: StatsData }) {
  const { text } = useStreamLocale()
  const games = data.feed.games.length
  const lines = useMemo(() => heroLines(data.records, games), [data.records, games])
  const told = useMemo(() => gamesTell(data), [data])
  return (
    <div className="tn-stats-overview">
      <StatsSummary data={data} />
      {lines.length > 0 && (
        <StatsGroup
          id={STATS_PLACES.heroes}
          title={text("Tướng", "Heroes")}
          control={
            <Link to={heroesHref(data.view.id, {})}>
              {text(`Cả ${lines.length} tướng`, `All ${lines.length} heroes`)}
              <StreamIcon name="chevronRight" size={15} />
            </Link>
          }
        >
          <div className="tn-stats-heroes">
            <HeroLeaders data={data} lines={lines} />
            <HeroGrid data={data} lines={lines} />
            <FewGames games={games} />
          </div>
          <StatsHighlights data={data} kind="heroes" />
        </StatsGroup>
      )}
      <StatsPlayers data={data} />
      {told && (
        <StatsGroup id="stats-games" title={text("Ván đấu", "Games")}>
          <StatsHighlights data={data} kind="games" />
        </StatsGroup>
      )}
      <StatsTeams data={data} />
    </div>
  )
}
