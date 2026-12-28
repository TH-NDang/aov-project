import { useStreamLocale } from "../../../components/stream-locale"
import "./month-strip.css"

/**
 * The twelve months of a year in one strip, those from `first` to `last` marked as one run. It says to the eye what the
 * words beside it say. `tight` leaves a month one letter where its name does not fit.
 */
export function MonthStrip({ first, last, tight }: { first: number; last: number; tight?: boolean }) {
  const { languageTag, locale } = useStreamLocale()
  const month = new Intl.DateTimeFormat(languageTag, {
    month: locale !== "en" ? "numeric" : tight ? "narrow" : "short",
    timeZone: "UTC",
  })
  return (
    <span className="tn-month-strip" aria-hidden="true">
      {Array.from({ length: 12 }, (_, at) => at + 1).map((number) => (
        <i
          key={number}
          data-due={(number >= first && number <= last) || undefined}
          data-first={number === first || undefined}
          data-last={number === last || undefined}
        >
          {month.format(Date.UTC(2027, number - 1, 15))}
        </i>
      ))}
    </span>
  )
}
