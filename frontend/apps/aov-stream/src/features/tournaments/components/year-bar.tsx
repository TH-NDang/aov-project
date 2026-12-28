import "./year-bar.css"

/**
 * How long an event lasts, in the calendar of a year: one bar where its days are set, a piece for each of the `months` it
 * is only expected in.
 */
export function YearBar({ months }: { months?: number }) {
  return (
    <span className="tn-year-bar" data-expected={months != null || undefined} aria-hidden="true">
      {Array.from({ length: months ?? 1 }, (_, piece) => (
        <i key={piece} />
      ))}
    </span>
  )
}
