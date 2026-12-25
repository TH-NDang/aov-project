import { Link } from "react-router"
import { ChevronRight, CircleCheck } from "lucide-react"
import { ErrorState, LoadingState } from "@/components/query-state"
import { formatNumber } from "@/lib/text"
import type { OtherWork } from "./use-other-work"
import "./other-work.css"

/** Work that needs a page of its own, each with how much of it waits. */
export function OtherWorkList({ work }: { work: OtherWork }) {
  return (
    <div className="tdy-other">
      {work.failed && <ErrorState message="Chưa đếm được hết việc, danh sách có thể còn thiếu." />}
      {!work.rows.length && work.pending && <LoadingState />}
      {!work.rows.length && !work.pending && !work.failed && (
        <p role="status" className="que-empty type-body">
          <CircleCheck aria-hidden className="size-7" />
          Hết việc khác
        </p>
      )}
      <ul>
        {work.rows.map((row) => (
          <li key={row.key}>
            <Link to={row.to} className="tdy-other-link">
              <span className="min-w-0 flex-1">
                <span className="type-body que-name">{row.title}</span>
                {row.note && <span className="type-meta block">{row.note}</span>}
              </span>
              <span className="type-section-title tabular-nums">{formatNumber(row.count)}</span>
              <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
