import type { CompetitionView } from "@aov/community-contracts"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import { RegionMark } from "../../../components/region-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { stageName } from "../../../lib/match-labels"
import { matchCalendar, type CalendarRun } from "../../../lib/match-calendar"
import { planZone } from "../../../lib/match-model"
import { useNow } from "../../../lib/use-now"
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
const span = ({ start, end }: CalendarRun) => (start === end ? short(start) : `${start.slice(8)}–${short(end)}`)

/**
 * The competition's month as a wall calendar, like the organizer's schedule card: a band across the days each stage
 * plays, with the flag of where, and under it which stage plays when and where.
 */
export function MonthCalendar({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const calendar = matchCalendar(view)
  if (!calendar) return null
  const { stages } = view.content.plan
  const today = dayKeyInZone(now, planZone(view.content.plan))
  const tone = (run: number) =>
    Math.max(
      0,
      stages.findIndex(({ code }) => code === calendar.runs[run]!.stageCode),
    ) % 4
  const name = (code: string) => stageName(stages.find((stage) => stage.code === code)?.name ?? code)
  // Runs of one stage at one place read as one line of the key.
  const key = new Map<string, { code: string; runs: CalendarRun[] }>()
  for (const run of calendar.runs) {
    const id = `${run.stageCode}|${run.venue?.city ?? ""}|${run.venue?.country ?? ""}`
    key.set(id, { code: run.stageCode, runs: [...(key.get(id)?.runs ?? []), run] })
  }
  return (
    <div className="tn-cal">
      {calendar.months.map(({ month, weeks }) => (
        <section key={month} aria-label={month}>
          <h3>
            {new Intl.DateTimeFormat(languageTag, { month: "long", year: "numeric", timeZone: "UTC" }).format(
              new Date(`${month}-01T00:00:00Z`),
            )}
          </h3>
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
                  {week.days.map(({ day, matches, run, inMonth }) => (
                    <span
                      key={day}
                      className="tn-cal-day"
                      data-out={!inMonth || undefined}
                      data-today={day === today || undefined}
                      data-tone={run != null && inMonth ? tone(run) : undefined}
                      title={
                        matches && inMonth
                          ? text(`${short(day)}: ${matches} trận`, `${short(day)}: ${matches} matches`)
                          : undefined
                      }
                    >
                      {Number(day.slice(8))}
                    </span>
                  ))}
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
    </div>
  )
}
