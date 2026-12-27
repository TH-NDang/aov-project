import type { ReactNode } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import type { ViewReport } from "@aov/community-contracts/post-views"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { dayMonth } from "@aov/ui/lib/time-zone"
import { ErrorState, LoadingState } from "@/components/query-state"
import { formatNumber } from "@/lib/text"
import { beganWithin, hasBefore } from "../model/post-views-model"
import { DayBars } from "./day-bars"
import "./view-figures.css"

/** How much was read within a period, beside the one before it, and on which days. */
export function ViewFigures({
  report,
  total,
  aside,
}: {
  report: UseQueryResult<ViewReport>
  total?: number
  /** Stands at the end of the first line. */
  aside?: ReactNode
}) {
  const { data } = report
  if (!data)
    return report.isError ? (
      <ErrorState message="Chưa tải được lượt xem." onRetry={() => void report.refetch()} />
    ) : (
      <LoadingState />
    )
  const { days, views, before } = data
  const began = beganWithin(data)
  return (
    <section className="vwf" aria-label="Lượt xem" data-older={report.isPlaceholderData || undefined}>
      <div className="vwf-head">
        <p className="vwf-sum">
          <strong className="vwf-number">{formatNumber(views)}</strong> lượt xem trong {days.length} ngày
        </p>
        {aside}
      </div>
      <MetaFacts
        look="pairs"
        facts={[
          { label: "Hôm nay", value: formatNumber(days.at(-1)!.views) },
          before > 0 && hasBefore(data) && { label: `${days.length} ngày trước đó`, value: formatNumber(before) },
          total !== undefined && { label: "Từ trước đến nay", value: formatNumber(total) },
          began && { label: "Bắt đầu đếm", value: dayMonth(began) },
        ]}
      />
      {data.since && <DayBars key={days.length} days={days} since={data.since} />}
    </section>
  )
}
