import type { TournamentContent, TournamentStatus } from "@aov/community-contracts"
import { Link } from "react-router"
import { AlertTriangle, Globe } from "lucide-react"
import { StatusPill } from "@/features/esports/components/primitives"
import { STATUS_LABELS } from "@/features/esports/model/labels"
import { statusConflict } from "../model/tournament-status"

const PUBLIC = "Công khai trên Stream"
const CHANGED = "Đã sửa sau khi xuất bản; người xem vẫn thấy bản cũ"

/**
 * Where a tournament stands, as far as it says something: a finished one is the rule and goes without saying. Beside
 * it what an editor checks: whether readers see it on Stream, how many of its games wait to be published again, and a
 * mark when its dates contradict the status. An editor gets the status the dates say as one button, which asks first.
 * The hint, the button and the link stand above the link of the row.
 */
export function TournamentRowStatus({
  content,
  published,
  changed,
  onFix,
}: {
  content: TournamentContent
  /** Undefined while it is not known. */
  published?: boolean
  /** The games edited since they were published, and where they are listed. */
  changed?: { games: number; href: string }
  onFix?: (status: TournamentStatus) => void
}) {
  const conflict = statusConflict(content)
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {content.status !== "FINISHED" && <StatusPill status={content.status} />}
        {published === true && (
          <span className="type-meta inline-flex items-center gap-1">
            <Globe aria-hidden="true" className="size-3.5 shrink-0 text-(--aov-success)" />
            <span className="sr-only">{PUBLIC}</span>
            <span aria-hidden="true">Công khai</span>
          </span>
        )}
        {/* Almost every tournament is a draft, so a phone names only those readers see. */}
        {published === false && <span className="type-meta @max-2xl:hidden">Chưa công khai</span>}
      </span>
      {!!changed?.games && (
        <Link
          to={changed.href}
          title={CHANGED}
          className="type-meta relative z-1 rounded underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {changed.games} ván chờ xuất bản lại
        </Link>
      )}
      {conflict && (
        <span className="type-meta flex flex-col items-start gap-0.5 text-(--aov-warning)">
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0" />
            {conflict.reason}
          </span>
          {onFix && (
            <button
              type="button"
              onClick={() => onFix(conflict.status)}
              className="relative z-1 rounded underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Đổi thành {STATUS_LABELS[conflict.status]}
            </button>
          )}
        </span>
      )}
    </div>
  )
}
