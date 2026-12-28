import { FoldButton } from "../../../components/fold-button"
import { RegionMark } from "../../../components/region-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { useFold } from "../../../lib/use-fold"
import { eventMonths, yearMonths, type YearEvent, type YearPlan } from "../../../lib/year-plan"
import { MonthStrip } from "./month-strip"
import { useYearEventWords, YearEventArt, YearEventLine } from "./year-event"
import "./year-months.css"

/** Months shown before the reader asks for the whole year. */
const MONTHS = 4

const monthName = (month: number, languageTag: string) =>
  new Intl.DateTimeFormat(languageTag, { month: "short", timeZone: "UTC" }).format(Date.UTC(2027, month - 1, 15))

/** An event under the month it begins in. A finger held on it opens its days over the months of the year. */
function MonthEvent({ event, year }: { event: YearEvent; year: number }) {
  const { name, line, tip } = useYearEventWords(event, year)
  return (
    <li data-main={!event.region || undefined}>
      <Tip
        hold
        label={tip.label}
        line={
          <>
            {tip.line}
            <span className="tn-month-tip">
              <MonthStrip {...eventMonths(event)} tight />
            </span>
          </>
        }
      >
        <YearEventLine event={event} className="tn-month-event">
          <span className="tn-month-mark">
            <YearEventArt event={event} without={<RegionMark code={event.region ?? "GLOBAL"} size={20} />} />
          </span>
          <span className="tn-month-name">
            <strong>{name}</strong>
            {line}
          </span>
          {event.region && (
            <span className="tn-month-region">
              <RegionMark code={event.region} size={16} />
            </span>
          )}
        </YearEventLine>
      </Tip>
    </li>
  )
}

/**
 * The calendar of a year on a phone: the months something begins in, one under another, each with its events. It opens on
 * the next ones and unfolds to the whole year, what is over included.
 */
export function YearMonths({ plan }: { plan: YearPlan }) {
  const { text, locale, languageTag } = useStreamLocale()
  const months = yearMonths(plan)
  const fold = useFold(months, MONTHS, `year-${plan.year}`)
  const next = months.findIndex(({ over }) => !over)
  const first = Math.max(0, Math.min(next < 0 ? months.length : next, months.length - MONTHS))
  const shown = fold.whole ? months : months.slice(first, first + MONTHS)
  return (
    <div className="tn-months">
      <ol>
        {shown.map(({ month, events, over }) => (
          <li key={month} className="tn-month" data-over={over || undefined}>
            <h3>
              <small>{text("Tháng", `${plan.year}`)}</small>{" "}
              <b data-word={locale === "en" || undefined}>{locale === "en" ? monthName(month, languageTag) : month}</b>
            </h3>
            <ul>
              {events.map((event) => (
                <MonthEvent key={event.view.id} event={event} year={plan.year} />
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <div className="tn-months-more">
        <FoldButton fold={fold} more={text("Xem cả năm", "See the whole year")} />
      </div>
    </div>
  )
}
