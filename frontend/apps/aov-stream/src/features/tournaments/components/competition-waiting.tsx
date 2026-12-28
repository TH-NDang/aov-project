import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { expectedMonths, monthsText } from "@aov/community-contracts/event-dates"
import { CompetitionName } from "../../../components/competition-name"
import { Crest } from "../../../components/crest"
import { EntityPageLink } from "../../../components/go-link"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamName } from "../../../components/team-name"
import { competitionChampion } from "../../../lib/champion-model"
import { championBanners } from "../../../lib/circuit-rows"
import { competitionCardsQuery } from "../../../lib/tournament-api"
import "./competition-waiting.css"

/** The twelve months of a year with those an event is due in marked, as one run. */
function DueMonths({ from, until }: { from: string; until: string }) {
  const { languageTag, locale } = useStreamLocale()
  const month = new Intl.DateTimeFormat(languageTag, {
    month: locale === "en" ? "short" : "numeric",
    timeZone: "UTC",
  })
  const year = Number(from.slice(0, 4))
  const last = until.startsWith(`${year}-`) ? Number(until.slice(5)) : 12
  const first = Number(from.slice(5))
  return (
    <ol className="tn-waiting-months" aria-hidden="true">
      {Array.from({ length: 12 }, (_, at) => at + 1).map((number) => (
        <li
          key={number}
          data-due={(number >= first && number <= last) || undefined}
          data-first={number === first || undefined}
          data-last={number === last || undefined}
        >
          {month.format(Date.UTC(year, number - 1, 15))}
        </li>
      ))}
    </ol>
  )
}

/** Who holds the title of its circuit, from the latest season that is over. */
function TitleHolder({ circuitId }: { circuitId: string }) {
  const { text } = useStreamLocale()
  const cards = useQuery(competitionCardsQuery)
  const seasons = (cards.data ?? []).filter(({ content }) => content.circuit?.id === circuitId)
  const banner = championBanners(seasons).find(({ won }) => won)
  const winner = banner && competitionChampion(banner.view)?.winner
  if (!winner) return null
  const name = <TeamName team={winner} />
  return (
    <div className="tn-waiting-holder">
      <Crest team={winner} />
      <div>
        <small>{text("Đương kim vô địch", "Title holder")}</small>
        <strong>
          {winner.id ? (
            <EntityPageLink kind="TEAM" id={winner.id} name={winner.name}>
              {name}
            </EntityPageLink>
          ) : (
            name
          )}
        </strong>
        <Link to={`/competitions/${banner.view.id}`}>
          <CompetitionName view={banner.view} bare />
        </Link>
      </div>
    </div>
  )
}

/**
 * The overview of an event whose matches are not known yet: the months it is due in where no day is set, what comes here
 * later, and who defends the title.
 */
export function CompetitionWaiting({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const { tournament, circuit } = view.content
  const months = expectedMonths(tournament)
  return (
    <section className="tn-waiting" aria-labelledby="competition-waiting">
      <div className="tn-waiting-when">
        {months && <small>{text("Dự kiến diễn ra", "Expected")}</small>}
        <h2 id="competition-waiting">
          {months
            ? monthsText(tournament, languageTag)
            : text("Lịch thi đấu chưa được công bố", "The schedule has not been announced")}
        </h2>
        {months && <DueMonths {...months} />}
        <p>
          {text(
            "Ngày thi đấu, đội tham dự và thể thức sẽ có ở đây khi ban tổ chức công bố.",
            "Dates, teams and format will be here once the organizer announces them.",
          )}
        </p>
      </div>
      {circuit && <TitleHolder circuitId={circuit.id} />}
    </section>
  )
}
