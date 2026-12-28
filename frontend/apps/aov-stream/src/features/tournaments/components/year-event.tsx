import type { ComponentPropsWithRef, ReactNode } from "react"
import { Link } from "react-router"
import { eventDays } from "../../../components/community-ui"
import { CompetitionArt } from "../../../components/competition-art"
import { DivisionMark } from "../../../components/division-mark"
import { StreamCircuitMark } from "../../../components/stream-circuit-mark"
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

/** The line of an event: it opens the page of the event, and only says what it says where the site has none. */
export function YearEventLine({ event: { view, game }, ...line }: { event: YearEvent } & ComponentPropsWithRef<"a">) {
  return game ? <span {...line} /> : <Link to={`/competitions/${view.id}`} {...line} />
}

/**
 * An event in the words of a calendar that names the year: its short name without it, and under that the other game it is
 * of, whom it is for, then who won it, that it is on, or when it is. `when` puts the last in other words, and `narrow`
 * leaves a game its tag alone.
 */
export function useYearEventWords(
  event: YearEvent,
  year: number,
  { when, narrow }: { when?: ReactNode; narrow?: boolean } = {},
) {
  const { text, eventName, languageTag } = useStreamLocale()
  const { view, game, winner, status, divisions } = event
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
    line: (state || game || divisions.length > 0) && (
      <small className="tn-year-line">
        {game && (
          <span className="tn-year-game">
            <i aria-hidden="true">
              <StreamCircuitMark mark={game.mark} />
            </i>
            {narrow ? game.short : game.name}
          </span>
        )}
        {divisions.map((division) => (
          <DivisionMark key={division} division={division} />
        ))}
        {state && <span className="tn-year-state">{state}</span>}
      </small>
    ),
    tip: {
      label: view.content.tournament.name,
      line: (
        <>
          {game && (
            <>
              {text("Giải của", "A tournament of")} {game.name}
              <br />
            </>
          )}
          {eventDays(view.content.tournament)}
        </>
      ),
    },
  }
}
