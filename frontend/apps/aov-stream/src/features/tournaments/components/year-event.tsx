import type { ReactNode } from "react"
import { eventDays } from "../../../components/community-ui"
import { CompetitionArt } from "../../../components/competition-art"
import { DivisionMark } from "../../../components/division-mark"
import { GameMark } from "../../../components/game-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { hasCompetitionArt } from "../../../lib/event-mark"
import { OTHER_GAMES } from "../../../lib/other-games"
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
 * An event in the words of a calendar that names the year: its short name without it, and under that the other game it is
 * of, whom it is for, then who won it, that it is on, or when it is. `when` puts the last in other words, and `narrow`
 * leaves the game its tag alone.
 */
export function useYearEventWords(
  event: YearEvent,
  year: number,
  { when, narrow }: { when?: ReactNode; narrow?: boolean } = {},
) {
  const { text, eventName, languageTag } = useStreamLocale()
  const { view, winner, status, divisions } = event
  const { game } = view.content.tournament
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
        <GameMark game={game} short={narrow} />
        {divisions.map((division) => (
          <DivisionMark key={division} division={division} />
        ))}
        {state && <span>{state}</span>}
      </small>
    ),
    tip: {
      label: view.content.tournament.name,
      line: (
        <>
          {game && (
            <>
              {text("Giải của", "A tournament of")} {OTHER_GAMES[game].name}
              <br />
            </>
          )}
          {eventDays(view.content.tournament)}
        </>
      ),
    },
  }
}
