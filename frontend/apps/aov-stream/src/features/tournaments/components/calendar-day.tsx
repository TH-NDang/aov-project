import { HoverCardArrow, HoverCardContent } from "@aov/ui/components/hover-card"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../../../components/stream-locale"
import type { CompetitionMatch } from "../../../lib/match-model"
import { dayMonth } from "../../../lib/match-time"
import { MatchRow } from "./match-row"
import "./calendar-day.css"

/** A day of the calendar in words: its weekday and its date, "Thứ Bảy 05/12". */
export const calendarDayName = (day: string, languageTag: string) =>
  `${formatCalendarDate(day, { weekday: "long" }, languageTag)} ${dayMonth(day, languageTag)}`

/**
 * The matches of a day of the calendar, a row each. `glance` shows a match at a glance before its page, where no card
 * holds the list already; `bare` rows leave out their round for a narrow card.
 */
export function DayMatches({
  entries,
  glance = false,
  bare = false,
}: {
  entries: CompetitionMatch[]
  glance?: boolean
  bare?: boolean
}) {
  return (
    <div className="tn-fixtures">
      {entries.map((entry) => (
        <MatchRow key={entry.match.key} entry={entry} bare={bare} glance={glance} />
      ))}
    </div>
  )
}

/** The card a day of the calendar opens beside it on a wide screen: the day, then its matches. */
export function DayCard({ day, entries }: { day: string; entries: CompetitionMatch[] }) {
  const { text, languageTag } = useStreamLocale()
  const count = entries.length
  return (
    <HoverCardContent side="bottom" align="center" sideOffset={8} collisionPadding={12} className="tn-cal-card">
      <HoverCardArrow asChild width={20} height={10}>
        <svg className="tn-cal-card-arrow" viewBox="0 0 20 10" aria-hidden="true">
          <path d="M0 0 10 10 20 0" />
        </svg>
      </HoverCardArrow>
      <header className="tn-cal-card-head">
        <strong>{calendarDayName(day, languageTag)}</strong>
        <span>{text(`${count} trận`, `${count} ${count === 1 ? "match" : "matches"}`)}</span>
      </header>
      <div className="tn-cal-card-list">
        <DayMatches entries={entries} bare />
      </div>
    </HoverCardContent>
  )
}
