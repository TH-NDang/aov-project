import { useEffect, useMemo, useRef, useState } from "react"
import type { CompetitionVenue, CompetitionView } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { stageName } from "../../../lib/match-labels"
import { matchCalendar, playStretches, type MatchCalendar, type PlayDay } from "../../../lib/match-calendar"
import { competitionMatches, planZone } from "../../../lib/match-model"
import { matchesOnDay } from "../../../lib/schedule-days"
import { useNow } from "../../../lib/use-now"
import { CalendarDay, type OpenDay } from "./calendar-day"
import "./play-days.css"

/** Weekdays from Sunday, as `getUTCDay` counts them. */
const WEEKDAYS: [string, string][] = [
  ["CN", "Su"],
  ["T2", "Mo"],
  ["T3", "Tu"],
  ["T4", "We"],
  ["T5", "Th"],
  ["T6", "Fr"],
  ["T7", "Sa"],
]
const weekday = (day: string) => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]!
const short = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`
/** Days from `start` to `end`, the month said once where both fall in it: "23–25/10", "30/11–02/12". */
const span = ({ start, end }: { start: string; end: string }) =>
  start === end
    ? short(start)
    : start.slice(0, 7) === end.slice(0, 7)
      ? `${start.slice(8)}–${short(end)}`
      : `${short(start)}–${short(end)}`

/** The colour of a stage wherever its days show: the order of the stage in the plan, four colours round. */
const toneOf = (view: CompetitionView, code: string) =>
  Math.max(
    0,
    view.content.plan.stages.findIndex((stage) => stage.code === code),
  ) % 4

/** The days one stage plays, the places it plays at and how many matches it has, in the order it first plays. */
type StageDays = { code: string; days: PlayDay[]; places: CompetitionVenue[]; matches: number }

function stageDays(calendar: MatchCalendar): StageDays[] {
  const stages = new Map<string, StageDays>()
  for (const play of calendar.days) {
    const { stageCode, venue } = calendar.runs[play.run]!
    const stage = stages.get(stageCode) ?? { code: stageCode, days: [], places: [], matches: 0 }
    stage.days.push(play)
    stage.matches += play.matches
    if (venue && !stage.places.includes(venue)) stage.places.push(venue)
    stages.set(stageCode, stage)
  }
  return [...stages.values()]
}

/**
 * When each stage plays, from its first day to its last, with the flags of where: the days of a competition under way
 * or over, in one line. Nothing where no match has a day.
 */
export function PlayBrief({ view }: { view: CompetitionView }) {
  const calendar = useMemo(() => matchCalendar(view), [view])
  if (!calendar) return null
  const { stages } = view.content.plan
  return (
    <ul className="tn-pd-key">
      {stageDays(calendar).map(({ code, days, places }) => (
        <li key={code} data-tone={toneOf(view, code)}>
          <strong>{stageName(stages.find((stage) => stage.code === code)?.name ?? code)}</strong>
          <span>{span({ start: days[0]!.day, end: days.at(-1)!.day })}</span>
          {[...new Set(places.map((place) => place.country).filter(Boolean))].map((country) => (
            <RegionMark key={country} code={country} size={16} />
          ))}
        </li>
      ))}
    </ul>
  )
}

/**
 * The days the competition plays, stage by stage, each day a leaf of a desk calendar: its weekday on the stage's
 * colour, its date, how many matches it has. Days in a row stand joined and a rest day parts them, so the rhythm of a
 * stage reads at a glance; every day of every month shows at once, with no month to turn. Today, or else the next day
 * that plays, is marked, and the days gone by step back. A day shows its matches in place: a card under it on a wide
 * screen, a page of the sheet on a phone, where the marked day is brought into view when the sheet opens.
 */
export function PlayDays({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const compact = usePageLayout() === "compact"
  const calendar = useMemo(() => matchCalendar(view), [view])
  const entries = useMemo(() => competitionMatches([view]), [view])
  const zone = planZone(view.content.plan)
  const today = dayKeyInZone(now, zone)
  // The day whose matches stand open: in its card on a wide screen, in the sheet on a phone.
  const [opened, open] = useState<OpenDay>(null)
  const frame = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (compact)
      frame.current?.querySelector("[data-when='today'], [data-when='next']")?.scrollIntoView({ block: "nearest" })
  }, [compact])
  if (!calendar) return null
  const coming = calendar.days.find(({ day }) => day >= today)?.day
  const { stages } = view.content.plan
  return (
    <div ref={frame} className="tn-playdays">
      {stageDays(calendar).map(({ code, days, places, matches }) => {
        const name = stageName(stages.find((stage) => stage.code === code)?.name ?? code)
        return (
          <section key={code} className="tn-pd-stage" data-tone={toneOf(view, code)} aria-label={name}>
            <header>
              <h3>{name}</h3>
              <MetaFacts
                facts={[
                  {
                    key: "when",
                    label: text("Ngày", "Dates"),
                    icon: <StreamIcon name="calendar" size={14} />,
                    value: span({ start: days[0]!.day, end: days.at(-1)!.day }),
                  },
                  ...places.map((place) => ({
                    key: `${place.country}:${place.city || place.name}`,
                    label: text("Nơi đấu", "Venue"),
                    icon: place.country ? <RegionMark code={place.country} size={14} /> : undefined,
                    value: place.city || place.name,
                  })),
                  {
                    key: "matches",
                    label: text("Số trận", "Matches"),
                    value: text(`${matches} trận`, `${matches} ${matches === 1 ? "match" : "matches"}`),
                  },
                ]}
              />
            </header>
            <ol className="tn-pd-pad">
              {playStretches(days).map((stretch) => (
                <li key={stretch[0]!.day} className="tn-pd-stretch">
                  {stretch.map(({ day, matches: count }) => {
                    const when = day === today ? "today" : day === coming ? "next" : day < today ? "past" : undefined
                    const [vi, en] = weekday(day)
                    const said = text(
                      `${short(day)}: ${count} trận`,
                      `${short(day)}: ${count} ${count === 1 ? "match" : "matches"}`,
                    )
                    return (
                      <CalendarDay
                        key={day}
                        day={day}
                        entries={matchesOnDay(entries, day, zone)}
                        opened={opened}
                        onOpened={open}
                        className="tn-pd-leaf"
                        data-when={when}
                        aria-label={when === "today" ? `${text("Hôm nay", "Today")}, ${said}` : said}
                      >
                        <span className="tn-pd-name" aria-hidden="true">
                          {when === "today"
                            ? text("Hôm nay", "Today")
                            : when === "next"
                              ? text("Sắp tới", "Next")
                              : text(vi, en)}
                        </span>
                        <span className="tn-pd-date" aria-hidden="true">
                          {day.slice(8)}
                          <small>/{day.slice(5, 7)}</small>
                        </span>
                        <span className="tn-pd-count" aria-hidden="true">
                          {text(`${count} trận`, `${count} ${count === 1 ? "match" : "matches"}`)}
                        </span>
                      </CalendarDay>
                    )
                  })}
                </li>
              ))}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
