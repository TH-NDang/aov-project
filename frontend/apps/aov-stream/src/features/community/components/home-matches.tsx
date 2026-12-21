import { Link } from "react-router"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionStatus } from "../../../lib/competition-model"
import { CompetitionLogo } from "../../../components/competition-card"
import { aheadCompetitions } from "../../../lib/directory-model"
import { competitionStatusLabels, dayRange, useFeaturedCompetitions } from "../../../components/community-ui"
import { useCompetitionName } from "../../../lib/use-competition-name"
import { CompetitionLong } from "../../../components/competition-long"
import { Tip } from "../../../components/stream-tip"

/** The side column's list of competitions that are on or about to start, so the home page always leads to them. */
export function HomeCompetitions() {
  const { text } = useStreamLocale()
  const named = useCompetitionName()
  const competitions = useFeaturedCompetitions()
  const items = aheadCompetitions(competitions.data?.items ?? []).slice(0, 5)
  if (!items.length) return null
  return (
    <section className="hub-card" aria-labelledby="home-competitions">
      <div className="hub-card-heading">
        <h2 id="home-competitions" className="hub-card-title">
          {text("Giải đang và sắp diễn ra", "Current and upcoming tournaments")}
        </h2>
        <Link to="/competitions" className="hub-card-more">
          {text("Tất cả", "All")}
        </Link>
      </div>
      <ul className="tn-mini-list">
        {items.map((view) => {
          const { tournament } = view.content
          const status = competitionStatus(view.content)
          return (
            <li key={view.id}>
              <Link to={`/competitions/${view.id}`}>
                <CompetitionLogo
                  name={tournament.name}
                  url={tournament.logoUrl}
                  darkUrl={tournament.logoDarkUrl}
                  circuit={view.content.circuit}
                />
                <span>
                  <Tip label={tournament.name} cut>
                    <strong>{named(view)}</strong>
                  </Tip>
                  <CompetitionLong view={view} />
                  <small>
                    {status && <b data-status={status}>{competitionStatusLabels()[status]}</b>}
                    {dayRange(tournament.startsOn, tournament.endsOn, text("Chờ lịch", "To be scheduled"))}
                  </small>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
