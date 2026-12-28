import type { ReactNode } from "react"
import { eventDays } from "../../../components/community-ui"
import { CompetitionArt } from "../../../components/competition-art"
import { DivisionMark } from "../../../components/division-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { hasCompetitionArt } from "../../../lib/event-mark"
import { seasonOfYear, shortCompetitionName } from "../../../lib/season-name"
import { yearEventDays, type YearEvent } from "../../../lib/year-plan"
import "./year-event.css"

/** The picture of an event in the calendar of a year; `without` stands in where it has neither a mark nor a logo. */
export function YearEventArt({ event: { view }, without = null }: { event: YearEvent; without?: ReactNode }) {
  if (!hasCompetitionArt(view.content)) return without
  return (
    <span className="tn-year-art" aria-hidden="true">
      <CompetitionArt content={view.content} />
    </span>
  )
}

/**
 * An event in the words of a calendar that names the year: its short name without it, and under that whom it is for, then
 * who won it, that it is on, or when it is. `when` puts the last in other words.
 */
export function useYearEventWords(event: YearEvent, year: number, when?: ReactNode) {
  const { text, eventName, languageTag } = useStreamLocale()
  const { view, winner, status, divisions } = event
  const short = eventName(shortCompetitionName(view))
  const state = winner ? (
    <>
      <StreamIcon name="trophy" size={13} />
      {winner.shortName || winner.name}
    </>
  ) : status === "ONGOING" ? (
    text("Đang diễn ra", "On now")
  ) : (
    (when ?? yearEventDays(event, languageTag))
  )
  return {
    name: seasonOfYear(short, year) || short,
    line: (state || divisions.length > 0) && (
      <small className="tn-year-line">
        {divisions.map((division) => (
          <DivisionMark key={division} division={division} />
        ))}
        {state && <span>{state}</span>}
      </small>
    ),
    tip: { label: view.content.tournament.name, line: eventDays(view.content.tournament) },
  }
}
