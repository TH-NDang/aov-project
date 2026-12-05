import { useMemo, useState } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { HoverCard, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { stageName } from "../../../lib/match-labels"
import { matchCalendar, type CalendarRun } from "../../../lib/match-calendar"
import { competitionMatches, planZone } from "../../../lib/match-model"
import { matchesOnDay } from "../../../lib/schedule-days"
import { useNow } from "../../../lib/use-now"
import { calendarDayName, DayCard, DayMatches } from "./calendar-day"
import "./month-calendar.css"

const WEEKDAYS: [string, string][] = [
  ["T2", "Mo"],
  ["T3", "Tu"],
  ["T4", "We"],
  ["T5", "Th"],
  ["T6", "Fr"],
  ["T7", "Sa"],
  ["CN", "Su"],
]
const short = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`
/** Days from `start` to `end`, the month said once where both fall in it: "23–25/10", "30/11–02/12". */
const span = ({ start, end }: { start: string; end: string }) =>
  start === end
    ? short(start)
    : start.slice(0, 7) === end.slice(0, 7)
      ? `${start.slice(8)}–${short(end)}`
      : `${short(start)}–${short(end)}`

/** The colour of a stage across the calendar: the order of the stage in the plan, four colours round. */
const toneOf = (view: CompetitionView, code: string) =>
  Math.max(
    0,
    view.content.plan.stages.findIndex((stage) => stage.code === code),
  ) % 4

/**
 * When each stage plays, from its first day to its last, with the flags of where: the calendar of a competition under
 * way or over, in one line. Nothing where no match has a day.
 */
export function MonthBrief({ view }: { view: CompetitionView }) {
  const calendar = matchCalendar(view)
  if (!calendar) return null
  const { stages } = view.content.plan
  const spans = new Map<string, { start: string; end: string; places: string[] }>()
  for (const run of calendar.runs) {
    const known = spans.get(run.stageCode)
    const place = run.venue?.country
    if (!known) spans.set(run.stageCode, { start: run.start, end: run.end, places: place ? [place] : [] })
    else {
      known.end = run.end
      if (place && !known.places.includes(place)) known.places.push(place)
    }
  }
  return (
    <ul className="tn-cal-key" data-brief="">
      {[...spans].map(([code, { start, end, places }]) => (
        <li key={code} data-tone={toneOf(view, code)}>
          <strong>{stageName(stages.find((stage) => stage.code === code)?.name ?? code)}</strong>
          <span>{span({ start, end })}</span>
          {places.map((place) => (
            <RegionMark key={place} code={place} size={16} />
          ))}
        </li>
      ))}
    </ul>
  )
}

/**
 * The competition's month as a wall calendar, like the organizer's schedule card: a band across the days each stage
 * plays, with the flag of where, and under it which stage plays when and where. A competition over several months shows
 * one at a time, the one of today or the nearest, with arrows to the others; the key under it covers them all. A day
 * with matches shows them in place: in a card beside it on a wide screen, in a sheet on a phone.
 */
export function MonthCalendar({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const compact = usePageLayout() === "compact"
  const calendar = matchCalendar(view)
  const zone = planZone(view.content.plan)
  const today = dayKeyInZone(now, zone)
  const entries = useMemo(() => competitionMatches([view]), [view])
  const months = calendar?.months ?? []
  const nearest = Math.max(0, months.filter(({ month }) => month <= today.slice(0, 7)).length - 1)
  const [picked, pick] = useState<number | null>(null)
  // The day whose matches stand open: in its card on a wide screen, in the sheet on a phone.
  const [opened, open] = useState<string | null>(null)
  if (!calendar) return null
  const shown = Math.min(picked ?? nearest, months.length - 1)
  const { stages } = view.content.plan
  const tone = (run: number) => toneOf(view, calendar.runs[run]!.stageCode)
  const name = (code: string) => stageName(stages.find((stage) => stage.code === code)?.name ?? code)
  // Runs of one stage at one place read as one line of the key.
  const key = new Map<string, { code: string; runs: CalendarRun[] }>()
  for (const run of calendar.runs) {
    const id = `${run.stageCode}|${run.venue?.city ?? ""}|${run.venue?.country ?? ""}`
    key.set(id, { code: run.stageCode, runs: [...(key.get(id)?.runs ?? []), run] })
  }
  return (
    <div className="tn-cal">
      {months.slice(shown, shown + 1).map(({ month, weeks }) => (
        <section key={month} aria-label={month}>
          <header>
            <h3 aria-live="polite">
              {new Intl.DateTimeFormat(languageTag, { month: "long", year: "numeric", timeZone: "UTC" }).format(
                new Date(`${month}-01T00:00:00Z`),
              )}
            </h3>
            {months.length > 1 && (
              <span className="tn-cal-turn">
                <button
                  type="button"
                  aria-label={text("Tháng trước", "Previous month")}
                  disabled={shown === 0}
                  onClick={() => pick(shown - 1)}
                >
                  <StreamIcon name="chevronLeft" size={16} />
                </button>
                <small>{`${shown + 1}/${months.length}`}</small>
                <button
                  type="button"
                  aria-label={text("Tháng sau", "Next month")}
                  disabled={shown === months.length - 1}
                  onClick={() => pick(shown + 1)}
                >
                  <StreamIcon name="chevronRight" size={16} />
                </button>
              </span>
            )}
          </header>
          <div className="tn-cal-grid">
            <div className="tn-cal-row" aria-hidden="true">
              {WEEKDAYS.map(([vi, en]) => (
                <span key={en} className="tn-cal-dow">
                  {text(vi, en)}
                </span>
              ))}
            </div>
            {weeks.map((week) => (
              <div key={week.days[0]!.day} className="tn-cal-week">
                <div className="tn-cal-row">
                  {week.days.map(({ day, matches, run, inMonth }) => {
                    const look = {
                      className: "tn-cal-day",
                      "data-out": !inMonth || undefined,
                      "data-today": day === today || undefined,
                      "data-tone": run != null && inMonth ? tone(run) : undefined,
                    }
                    if (!matches || !inMonth)
                      return (
                        <span key={day} {...look}>
                          {Number(day.slice(8))}
                        </span>
                      )
                    const said = text(
                      `${short(day)}: ${matches} trận`,
                      `${short(day)}: ${matches} ${matches === 1 ? "match" : "matches"}`,
                    )
                    const button = (
                      <button
                        key={day}
                        type="button"
                        {...look}
                        aria-label={said}
                        aria-haspopup={compact ? "dialog" : undefined}
                        aria-expanded={opened === day}
                        onClick={() => open(day)}
                      >
                        {Number(day.slice(8))}
                      </button>
                    )
                    if (compact) return button
                    // A press opens the card too, where nothing can point at the day.
                    return (
                      <HoverCard
                        key={day}
                        openDelay={280}
                        closeDelay={120}
                        open={opened === day}
                        onOpenChange={(on) => open((last) => (on ? day : last === day ? null : last))}
                      >
                        <HoverCardTrigger asChild>{button}</HoverCardTrigger>
                        <DayCard day={day} entries={matchesOnDay(entries, day, zone)} />
                      </HoverCard>
                    )
                  })}
                </div>
                {week.bands.length > 0 && (
                  <div className="tn-cal-row">
                    {week.bands.map((band) => {
                      const run = calendar.runs[band.run]!
                      return (
                        <span
                          key={`${band.run}:${band.from}`}
                          className="tn-cal-band"
                          data-tone={tone(band.run)}
                          style={{ gridColumn: `${band.from + 1} / ${band.to + 2}` }}
                        >
                          <span>{name(run.stageCode)}</span>
                          {run.venue?.country && <RegionMark code={run.venue.country} size={16} />}
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
      <ul className="tn-cal-key">
        {[...key.values()].map(({ code, runs }) => {
          const venue = runs[0]!.venue
          return (
            <li key={`${code}:${runs[0]!.start}`} data-tone={tone(calendar.runs.indexOf(runs[0]!))}>
              <strong>{name(code)}</strong>
              <span>{runs.map(span).join(", ")}</span>
              {venue && (
                <span>
                  {venue.country && <RegionMark code={venue.country} size={16} />}
                  {venue.city || venue.name}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {compact && (
        <PublicDrawer open={opened != null} onOpenChange={(on) => !on && open(null)}>
          <PublicDrawerContent title={opened ? calendarDayName(opened, languageTag) : undefined}>
            {opened && <DayMatches entries={matchesOnDay(entries, opened, zone)} glance />}
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </div>
  )
}
