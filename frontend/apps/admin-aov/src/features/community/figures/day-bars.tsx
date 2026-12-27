import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { dayMonth } from "@aov/ui/lib/time-zone"
import { formatNumber } from "@/lib/text"
import { busiest, chartTop, dayName, namedDays, type DayAmount } from "../model/post-figures-model"
import "./day-bars.css"

/**
 * What each day had as a row of bars. The line over them says the day pointed at, tapped or stepped to with the
 * arrows, and the busiest one otherwise. Today is lighter, because it is not over.
 */
export function DayBars({
  name,
  days,
  began,
  low,
}: {
  /** What is counted. */
  name: string
  days: readonly DayAmount[]
  /** The day counting began, when it lies among them. */
  began: string | null
  low: boolean
}) {
  const [at, setAt] = useState<number | null>(null)
  const last = days.length - 1
  const top = chartTop(days)
  const named = namedDays(days)
  const most = busiest(days)
  const shown = at !== null && at <= last ? at : null
  const said = shown ?? most
  const told = days[said]
  const unknown = (day: string) => !!began && day < began
  const what = name.toLowerCase()

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    setAt(Math.min(last, Math.max(0, Math.floor(((event.clientX - left) / width) * days.length))))
  }
  const step = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!by) return
    event.preventDefault()
    setAt((now) => Math.min(last, Math.max(0, now === null ? last : now + by)))
  }

  return (
    <figure className="dyb" data-low={low || undefined}>
      <figcaption className="dyb-told">
        <span className="type-label">Theo ngày</span>
        {told && (
          <span className="type-meta" aria-live="polite">
            {shown === null && "Nhiều nhất: "}
            {said === last ? "Hôm nay" : dayName(told.day)}{" "}
            <strong className="dyb-number">
              {unknown(told.day) ? "Chưa đếm" : `${formatNumber(told.amount)} lượt`}
            </strong>
          </span>
        )}
      </figcaption>
      <div className="dyb-chart" style={{ "--dyb-days": days.length } as CSSProperties}>
        <div className="dyb-scale type-meta" aria-hidden>
          {[top, top / 2, 0].map((mark) => (
            <span key={mark}>{formatNumber(mark)}</span>
          ))}
        </div>
        <div
          className="dyb-plot"
          role="img"
          tabIndex={0}
          aria-label={`Biểu đồ ${what} theo ngày, phím trái và phải để đọc từng ngày`}
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={(event) => event.pointerType === "mouse" && setAt(null)}
          onKeyDown={step}
          onBlur={() => setAt(null)}
        >
          {days.map(({ day, amount }, index) => (
            <span
              key={day}
              className="dyb-day"
              data-told={index === shown || undefined}
              data-today={index === last || undefined}
            >
              {amount > 0 && <span className="dyb-bar rounded-t-sm" style={{ height: `${(amount / top) * 100}%` }} />}
            </span>
          ))}
        </div>
        <div className="dyb-names type-meta" aria-hidden>
          {days.map(({ day }, index) => (
            <span key={day} data-edge={(index === last && named.size < days.length) || undefined}>
              {named.has(index) && <span className="dyb-name">{dayMonth(day)}</span>}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{name} theo ngày</caption>
        <tbody>
          {days.map(({ day, amount }) => (
            <tr key={day}>
              <th scope="row">{dayName(day)}</th>
              <td>{unknown(day) ? "Chưa đếm" : formatNumber(amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
