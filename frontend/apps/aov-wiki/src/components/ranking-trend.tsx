import { useState, type KeyboardEvent, type PointerEvent } from "react"
import type { HeroRankingSnapshot } from "@aov/ui/lib/hero-ranking"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { filledRuns, fittingLabels, niceTicks } from "../lib/chart-scale"
import { captureSpan } from "../lib/board-week"
import { patchDayLabel } from "../lib/patch-day-label"
import { isRate, MEASURE_NAMES, measureChange, measureText, type RankingMeasure } from "../lib/ranking-series"
import { useElementWidth } from "../lib/use-element-width"
import { ChangeKindMark } from "./change-tag"
import { RankingChange } from "./ranking-change"
import "./ranking-trend.css"

/** A patch drawn on a trend; `kind` is what it did to the hero, left out when it left the hero alone. */
export interface TrendPatch {
  code: string
  /** The market's calendar day. */
  day: string
  kind?: string
}

const EDGE = { top: 30, right: 14, bottom: 24, left: 50 }
const VN = "Asia/Ho_Chi_Minh"

/**
 * One figure of one hero across the captures of a market, with each patch as an upright line: a patch that changed the
 * hero carries the mark of its change, so a reader sees what the figure did after it. The line breaks where the board
 * had no sure value. Pointing at the chart, or the arrow keys on it, reads one capture at a time; the same values stand
 * in a table for screen readers.
 */
export function RankingTrend({
  measure,
  snapshots,
  values,
  patches,
  height = 196,
}: {
  measure: RankingMeasure
  /** Oldest first, one for each value. */
  snapshots: readonly Pick<HeroRankingSnapshot, "capturedAt" | "sourceTimeZone" | "periodLabel">[]
  values: readonly (number | null)[]
  patches: readonly TrendPatch[]
  height?: number
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [frame, width] = useElementWidth<HTMLDivElement>()
  const [read, setRead] = useState<number | null>(null)
  const name = text(...MEASURE_NAMES[measure].name)
  const write = (value: number | null) => measureText(measure, value, locale, true)
  const days = snapshots.map((row) => patchDayLabel(row.capturedAt, row.sourceTimeZone ?? VN))
  const known = values.filter((value) => value !== null)
  if (known.length < 2)
    return (
      <p className="wiki-ranking-trend-waiting">
        {text("Cần thêm một lần cập nhật nữa để vẽ xu hướng.", "One more update is needed to draw a trend.")}
      </p>
    )

  const times = snapshots.map((row) => Date.parse(row.capturedAt))
  const start = times[0]!
  const end = times.at(-1)!
  const x = (time: number) => EDGE.left + ((time - start) / (end - start)) * (width - EDGE.left - EDGE.right)
  const ticks = niceTicks(Math.min(...known), Math.max(...known), 3)
  const low = ticks[0]!
  const high = ticks.at(-1)!
  const y = (value: number) => height - EDGE.bottom - ((value - low) / (high - low)) * (height - EDGE.top - EDGE.bottom)
  const marks = patches
    .map((patch) => ({ ...patch, time: Date.parse(`${patch.day}T00:00:00Z`) }))
    .filter((patch) => patch.time > start && patch.time < end)
    .map((patch) => ({ ...patch, x: x(patch.time) }))
  const labelled = fittingLabels(
    marks.map((mark) => ({ x: mark.x, kept: !!mark.kind })),
    46,
  )
  const dayLabels = fittingLabels(
    times.map((time, at) => ({ x: x(time), kept: at === 0 })),
    44,
  )
  const previous =
    read === null
      ? null
      : (values
          .slice(0, read)
          .filter((value) => value !== null)
          .at(-1) ?? null)

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left
    const nearest = times.reduce(
      (best, time, index) => (Math.abs(x(time) - at) < Math.abs(x(times[best]!) - at) ? index : best),
      0,
    )
    setRead(nearest)
  }
  const step = (event: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!move) return
    event.preventDefault()
    setRead((current) =>
      Math.min(times.length - 1, Math.max(0, (current ?? times.length - 1) + (current === null ? 0 : move))),
    )
  }

  return (
    <figure className="wiki-ranking-trend">
      <div
        ref={frame}
        className="wiki-ranking-trend-plot"
        style={{ height }}
        tabIndex={0}
        role="group"
        aria-label={text(`${name} qua các lần cập nhật`, `${name} over the updates`)}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setRead(null)}
        onKeyDown={step}
        onBlur={() => setRead(null)}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  className="wiki-ranking-trend-grid"
                  x1={EDGE.left}
                  x2={width - EDGE.right}
                  y1={y(tick)}
                  y2={y(tick)}
                />
                <text className="wiki-ranking-trend-tick" x={EDGE.left - 8} y={y(tick) + 4} textAnchor="end">
                  {tick.toLocaleString(locale, { notation: "compact", maximumFractionDigits: 1 })}
                  {isRate(measure) && "%"}
                </text>
              </g>
            ))}
            {times.map(
              (time, at) =>
                dayLabels.has(at) && (
                  <text
                    key={at}
                    className="wiki-ranking-trend-tick"
                    x={x(time)}
                    y={height - 6}
                    textAnchor={at === times.length - 1 ? "end" : at === 0 ? "start" : "middle"}
                  >
                    {days[at]}
                  </text>
                ),
            )}
            {marks.map((mark) => (
              <line
                key={mark.code}
                className="wiki-ranking-trend-patch"
                data-own={mark.kind ? "" : undefined}
                x1={mark.x}
                x2={mark.x}
                y1={EDGE.top - 6}
                y2={height - EDGE.bottom}
              />
            ))}
            {read !== null && (
              <line
                className="wiki-ranking-trend-cross"
                x1={x(times[read]!)}
                x2={x(times[read]!)}
                y1={EDGE.top}
                y2={height - EDGE.bottom}
              />
            )}
            {filledRuns(values).map((run) => (
              <path
                key={run[0]}
                className="wiki-ranking-trend-line"
                d={run.map((at, index) => `${index ? "L" : "M"}${x(times[at]!)} ${y(values[at]!)}`).join("")}
              />
            ))}
            {values.map(
              (value, at) =>
                value !== null && (
                  <circle
                    key={at}
                    className="wiki-ranking-trend-dot"
                    data-read={at === read || undefined}
                    cx={x(times[at]!)}
                    cy={y(value)}
                    r={at === read ? 5.5 : 4}
                  />
                ),
            )}
          </svg>
        )}
        {marks.map(
          (mark, at) =>
            labelled.has(at) && (
              <span
                key={mark.code}
                className="wiki-ranking-trend-label"
                data-own={mark.kind ? "" : undefined}
                style={{ left: mark.x }}
                aria-hidden="true"
              >
                {mark.kind && <ChangeKindMark kind={mark.kind} size={16} />}
                {patchDayLabel(mark.day, VN)}
              </span>
            ),
        )}
        {read !== null && (
          <span
            className="wiki-ranking-trend-card"
            data-side={x(times[read]!) > width / 2 ? "left" : "right"}
            style={{ left: x(times[read]!) }}
            role="status"
          >
            <strong>{write(values[read] ?? null)}</strong>
            <RankingChange measure={measure} change={measureChange(measure, previous, values[read] ?? null)} />
            <span>{captureSpan(snapshots[read]!)}</span>
          </span>
        )}
      </div>
      <figcaption className="sr-only">
        <table>
          <caption>{name}</caption>
          <tbody>
            {values.map((value, at) => (
              <tr key={at}>
                <th scope="row">{captureSpan(snapshots[at]!)}</th>
                <td>{write(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  )
}

/** The same line without its axes, for a table's cell: which way a figure has been heading. */
export function RankingSpark({
  values,
  width = 88,
  height = 24,
}: {
  values: readonly (number | null)[]
  width?: number
  height?: number
}) {
  const known = values.filter((value) => value !== null)
  if (known.length < 2) return null
  const low = Math.min(...known)
  const span = Math.max(...known) - low || 1
  const x = (at: number) => 4 + (at / (values.length - 1)) * (width - 8)
  const y = (value: number) => height - 4 - ((value - low) / span) * (height - 8)
  const last = filledRuns(values).at(-1)!.at(-1)!
  return (
    <svg className="wiki-ranking-spark" width={width} height={height} aria-hidden="true">
      {filledRuns(values).map((run) => (
        <path
          key={run[0]}
          d={run.map((at, index) => `${index ? "L" : "M"}${x(at).toFixed(1)} ${y(values[at]!).toFixed(1)}`).join("")}
        />
      ))}
      <circle cx={x(last)} cy={y(values[last]!)} r="2.5" />
    </svg>
  )
}
