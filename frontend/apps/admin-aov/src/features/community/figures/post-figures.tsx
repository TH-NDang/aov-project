import type { ReactNode } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import type { PostFigures as Figures, PostMeasure } from "@aov/community-contracts/post-figures"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@aov/ui/components/select"
import { dayMonth } from "@aov/ui/lib/time-zone"
import { ErrorState, LoadingState } from "@/components/query-state"
import { formatNumber } from "@/lib/text"
import { measured, MEASURES, measureNames, PERIODS } from "../model/post-figures-model"
import { DayBars } from "./day-bars"
import "./post-figures.css"

/** Which figures are on screen; the choice stays while one post after another is opened. */
export interface FigureChoice {
  days: number
  onDays: (days: number) => void
  measure: PostMeasure
  onMeasure: (measure: PostMeasure) => void
}

/** The views and likes of a period; the one that is chosen stands beside the period before it and day by day. */
export function PostFigures({
  read,
  choice: { days, onDays, measure, onMeasure },
  allTime,
  aside,
  low = false,
}: {
  read: UseQueryResult<Figures>
  choice: FigureChoice
  /** What the chosen measure came to since the post was written. */
  allTime?: ReactNode
  /** Stands beside the period. */
  aside?: ReactNode
  /** Keeps the chart low, where more of the page comes after it. */
  low?: boolean
}) {
  const { data } = read
  const shown = data && measured(data, measure)
  return (
    <section className="pfg" aria-label="Số liệu" data-older={read.isPlaceholderData || undefined}>
      <div className="pfg-period">
        <Select value={String(days)} onValueChange={(next) => onDays(Number(next))}>
          <SelectTrigger size="sm" aria-label="Khoảng thời gian">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            {PERIODS.map((period) => (
              <SelectItem key={period} value={String(period)}>
                {period} ngày qua
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {aside}
      </div>
      {!data || !shown ? (
        read.isError ? (
          <ErrorState message="Chưa tải được số liệu." onRetry={() => void read.refetch()} />
        ) : (
          <LoadingState />
        )
      ) : (
        <>
          <div className="pfg-measures" role="group" aria-label="Số liệu xem theo ngày">
            {MEASURES.map((one) => (
              <button
                key={one}
                type="button"
                className="pfg-measure rounded-md"
                aria-pressed={one === measure}
                onClick={() => onMeasure(one)}
              >
                <span className="type-label">{measureNames[one].name}</span>
                <span className="pfg-number">{formatNumber(measured(data, one).total)}</span>
              </button>
            ))}
          </div>
          <MetaFacts
            look="pairs"
            facts={[
              { label: "Hôm nay", value: formatNumber(shown.days.at(-1)!.amount) },
              !!shown.before && { label: `${days} ngày trước đó`, value: formatNumber(shown.before) },
              allTime !== undefined && { label: "Từ trước đến nay", value: allTime },
              shown.began && { label: "Bắt đầu đếm", value: dayMonth(shown.began) },
            ]}
          />
          {shown.counted && (
            <DayBars
              key={`${measure} ${shown.days.length}`}
              name={measureNames[measure].name}
              days={shown.days}
              began={shown.began}
              low={low}
            />
          )}
        </>
      )}
    </section>
  )
}
