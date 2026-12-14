import { useMemo, useRef, type MouseEvent } from "react"
import { Link, useNavigate } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import { heroLines } from "../../../lib/hero-model"
import { heroesHref } from "../../../lib/heroes-view"
import { heroesOpen, statsHref } from "../../../lib/statistics-routes"
import { FewGames } from "./fact-few"
import { HeroLeaders } from "./hero-leaders"
import { LaneStage } from "./lane-stage"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { StatsHeroes } from "./stats-heroes"
import { StatsHighlights } from "./stats-highlights"
import { StatsBar } from "./stats-parts"
import { StatsTeams } from "./stats-teams"
import "./stats-overview.css"

/**
 * The statistics on one page, read from the top with no tabs to choose: what is counted with the way to find games by
 * their draft beside it, then the heroes that lead and those of each lane, or every hero where the reader opened them
 * in place, then what the games are remembered by (each fact a section), and the teams stage by stage last since they
 * are the longest part. A hero, a team and the search open in a panel over the page. `params` are those of the
 * statistics under what is open over them.
 */
export function StatsOverview({ data, params }: { data: StatsData; params: URLSearchParams }) {
  const { text, languageTag } = useStreamLocale()
  const navigate = useNavigate()
  const section = useRef<HTMLDivElement>(null)
  const games = data.feed.games.length
  const lines = useMemo(() => heroLines(data.records, games), [data.records, games])
  const scope = data.period?.key
  const open = heroesOpen(params)
  // Folding the list brings its start back into view where the reader had scrolled past it.
  const fold = (event: MouseEvent) => {
    event.preventDefault()
    const part = section.current
    if (part && part.getBoundingClientRect().top < 0) part.scrollIntoView({ block: "start", behavior: "instant" })
    void navigate(statsHref(data.view.id, { scope }), { replace: true })
  }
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
        <div ref={section} className="tn-stats-heroes-part">
          <Section
            title={text("Tướng", "Heroes")}
            note={open ? text(`${lines.length} tướng`, `${lines.length} heroes`) : undefined}
            control={
              open ? (
                <Link to={statsHref(data.view.id, { scope })} replace onClick={fold} aria-expanded="true">
                  {text("Thu gọn", "Show less")}
                  <StreamIcon name="chevronUp" size={15} />
                </Link>
              ) : (
                <Link to={heroesHref(data.view.id, {}, scope)} replace aria-expanded="false">
                  {text(`Cả ${lines.length} tướng`, `All ${lines.length} heroes`)}
                  <StreamIcon name="chevronDown" size={15} />
                </Link>
              )
            }
          >
            {open ? (
              <StatsHeroes data={data} params={params} />
            ) : (
              <div className="tn-stats-heroes">
                <HeroLeaders data={data} lines={lines} />
                <LaneStage data={data} />
                <FewGames games={games} />
              </div>
            )}
          </Section>
        </div>
      )}
      <StatsHighlights data={data} />
      <StatsTeams data={data} />
    </div>
  )
}
