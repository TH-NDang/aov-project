import type { CompetitionView } from "@aov/community-contracts"
import { expectedMonths, monthsText } from "@aov/community-contracts/event-dates"
import { useStreamLocale } from "../../../components/stream-locale"
import { roadmapOf } from "../../../lib/roadmaps"
import { MonthStrip } from "./month-strip"
import { RoadmapSource } from "./roadmap-source"
import "./competition-waiting.css"

/** The last month of an event in the year it begins in. */
const lastMonth = ({ from, until }: { from: string; until: string }) =>
  until.slice(0, 4) === from.slice(0, 4) ? Number(until.slice(5)) : 12

/**
 * The overview of an event whose matches are not known yet: the months it is due in where no day is set, what comes here
 * later, and the roadmap those months are taken from.
 */
export function CompetitionWaiting({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const { tournament, circuit } = view.content
  const months = expectedMonths(tournament)
  const roadmap = months && roadmapOf(view)
  return (
    <section className="tn-waiting" aria-labelledby="competition-waiting">
      <div className="tn-waiting-when">
        {months && <small>{text("Dự kiến diễn ra", "Expected")}</small>}
        <h2 id="competition-waiting">
          {months
            ? monthsText(tournament, languageTag)
            : text("Lịch thi đấu chưa được công bố", "The schedule has not been announced")}
        </h2>
        {months && (
          <div className="tn-waiting-months">
            <MonthStrip first={Number(months.from.slice(5))} last={lastMonth(months)} />
          </div>
        )}
        <p>
          {text(
            "Ngày thi đấu, đội tham dự và thể thức sẽ có ở đây khi ban tổ chức công bố.",
            "Dates, teams and format will be here once the organizer announces them.",
          )}
        </p>
      </div>
      {roadmap && (
        <div className="tn-waiting-source">
          <RoadmapSource roadmap={roadmap} circuit={circuit?.code ?? null} />
        </div>
      )}
    </section>
  )
}
