import { calendarDaysBetween, formatCalendarDate } from "@aov/ui/lib/time-zone"
import { Abbr } from "../../../components/abbr"
import { useStreamLocale } from "../../../components/stream-locale"
import { dayDistance, dayRuns, NEAR_DAYS } from "../../../lib/match-time"

/**
 * A play day (yyyy-mm-dd) as a reader takes it in at a glance: today, tomorrow, "in 3 days" within a week of
 * `today`, its weekday further off. Pointed at, focused or tapped it gives the full date, how far off it is when the
 * words did not say so, and `more`, such as the hours played that day; a phone shows no "i" on it, as on any date.
 * Inside a link (`inside`) the press goes on to it.
 */
export function DayWhen({
  day,
  today,
  more,
  inside = false,
}: {
  day: string
  today: string
  more?: string
  inside?: boolean
}) {
  const { languageTag } = useStreamLocale()
  const apart = calendarDaysBetween(today, day, "UTC")
  const near = Math.abs(apart) <= NEAR_DAYS
  const long = formatCalendarDate(
    day,
    { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" },
    languageTag,
  )
  const words = near ? dayDistance(apart, languageTag) : formatCalendarDate(day, { weekday: "long" }, languageTag)
  const tip = [near ? null : dayDistance(apart, languageTag), more].filter(Boolean).join(" · ")
  return <Abbr short={words} long={long} more={tip || undefined} inside={inside} quiet />
}

/**
 * The days a round is played, as a heading names them: "tomorrow" for one day near today, the dates otherwise, such as
 * "17–18/12". Pointed at it gives the full dates and when they start or ended, counted from `today`.
 */
export function DaysWhen({ days, today }: { days: string[]; today: string }) {
  const { text, languageTag } = useStreamLocale()
  const sorted = [...new Set(days)].sort()
  const [first, last] = [sorted[0], sorted.at(-1)]
  if (!first || !last) return null
  const full = (day: string) =>
    formatCalendarDate(day, { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }, languageTag)
  const [starts, ends] = [calendarDaysBetween(today, first, "UTC"), calendarDaysBetween(today, last, "UTC")]
  const said = (apart: number) => dayDistance(apart, languageTag).toLocaleLowerCase(languageTag)
  if (first === last && Math.abs(starts) <= NEAR_DAYS)
    return <Abbr short={dayDistance(starts, languageTag)} long={full(first)} quiet />
  const tip =
    starts > 0
      ? text(`Bắt đầu ${said(starts)}`, `Starts ${said(starts)}`)
      : ends < 0
        ? text(`Kết thúc ${said(ends)}`, `Ended ${said(ends)}`)
        : text("Đang diễn ra", "Under way")
  return (
    <Abbr
      short={dayRuns(sorted, languageTag)}
      long={first === last ? full(first) : `${full(first)} – ${full(last)}`}
      more={tip}
      quiet
    />
  )
}
