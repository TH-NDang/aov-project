import type { ReactNode } from "react"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { eventDays } from "../../../components/community-ui"
import { CompetitionArt } from "../../../components/competition-art"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { seasonOfYear, shortCompetitionName } from "../../../lib/season-name"
import { yearEventDays, type YearEvent } from "../../../lib/year-plan"
import "./year-event.css"

/** The picture of an event in the calendar of a year; `without` stands in where it has no circuit's mark nor a logo. */
export function YearEventArt({ event: { view }, without = null }: { event: YearEvent; without?: ReactNode }) {
  const { tournament, circuit } = view.content
  if (!tournament.logoUrl && !tournament.logoDarkUrl && !circuitMarkOf(circuit?.code)) return without
  return (
    <span className="tn-year-art" aria-hidden="true">
      <CompetitionArt content={view.content} />
    </span>
  )
}

/**
 * An event in the words of a calendar that names the year: its short name without it, and under that who won it, that it
 * is on, or when it is. `when` puts the last in other words.
 */
export function useYearEventWords(event: YearEvent, year: number, when?: ReactNode) {
  const { text, eventName, languageTag } = useStreamLocale()
  const { view, winner, status } = event
  const short = eventName(shortCompetitionName(view))
  return {
    name: seasonOfYear(short, year) || short,
    line: winner ? (
      <>
        <StreamIcon name="trophy" size={13} />
        {winner.shortName || winner.name}
      </>
    ) : status === "ONGOING" ? (
      text("Đang diễn ra", "On now")
    ) : (
      (when ?? yearEventDays(event, languageTag))
    ),
    tip: { label: view.content.tournament.name, line: eventDays(view.content.tournament) },
  }
}
