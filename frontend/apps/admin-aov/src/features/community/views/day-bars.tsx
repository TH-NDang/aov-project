import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import type { ViewDay } from "@aov/community-contracts/post-views"
import { dayMonth } from "@aov/ui/lib/time-zone"
import { formatNumber } from "@/lib/text"
import { busiest, chartTop, dayName, namedDays } from "../model/post-views-model"
import "./day-bars.css"

/**
 * The views of each day as a row of bars. The line over them says the day pointed at, tapped or stepped to with the
 * arrows, and the busiest one otherwise. Today is lighter, because it is not over.
 */
export function DayBars({ days, since }: { days: readonly ViewDay[]; since: string }) {
  const [at, setAt] = useState<number | null>(null)
  const last = days.length - 1
  const top = chartTop(days)
  const named = namedDays(days)
  const most = busiest(days)
  const shown = at !== null && at <= last ? at : null
  const said = shown ?? most
  const told = days[said]
  const unknown = (day: string) => day < since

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
    <figure className="dyb">
      <figcaption className="dyb-told">
        <span className="type-label">Theo ngày</span>
        {told && (
          <span className="type-meta" aria-live="polite">
            {shown === null && "Nhiều nhất: "}
            {said === last ? "Hôm nay" : dayName(told.day)}{" "}
            <strong className="dyb-number">
              {unknown(told.day) ? "Chưa đếm" : `${formatNumber(told.views)} lượt`}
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
          aria-label="Biểu đồ lượt xem theo ngày, phím trái và phải để đọc từng ngày"
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={(event) => event.pointerType === "mouse" && setAt(null)}
          onKeyDown={step}
          onBlur={() => setAt(null)}
        >
          {days.map(({ day, views }, index) => (
            <span
              key={day}
              className="dyb-day"
              data-told={index === shown || undefined}
              data-today={index === last || undefined}
            >
              {views > 0 && <span className="dyb-bar rounded-t-sm" style={{ height: `${(views / top) * 100}%` }} />}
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
        <caption>Lượt xem theo ngày</caption>
        <tbody>
          {days.map(({ day, views }) => (
            <tr key={day}>
              <th scope="row">{dayName(day)}</th>
              <td>{unknown(day) ? "Chưa đếm" : formatNumber(views)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
