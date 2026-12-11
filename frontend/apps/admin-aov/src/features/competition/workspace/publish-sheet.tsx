import { ExternalLink, Send } from "lucide-react"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { publicSite } from "@/features/community/api/page-api"
import { ContentChecksPanel } from "./content-check"
import { DataChecksPanel } from "./data-checks-panel"
import type { PendingChange, WorkspaceCheck } from "./model"
import type { Workspace } from "./parts"
import { PublishGames } from "./publish-games"
import { SheetSection, SideSheet } from "./side-sheet"
import type { DataIssues } from "./use-data-issues"

const SHOWN_CHANGES = 8

/**
 * What is left to do and what readers would get, from any tab: the faults and gaps, the changes not public yet, the
 * games, and the parts the owner checked by hand. Publishing is done from its foot.
 */
export function PublishSheet({
  ws,
  record,
  found,
  checks,
  pending,
  onPublish,
  onWithdraw,
  onClose,
}: {
  ws: Workspace
  /** The tournament record; absent while it loads. */
  record?: DocumentView<TournamentContent>
  found: DataIssues
  checks: WorkspaceCheck[]
  pending: PendingChange[]
  onPublish: () => void
  onWithdraw: () => void
  onClose: () => void
}) {
  const { entry, access } = ws
  const missing = checks
    .filter((check) => check.state === "todo")
    .sort((a, b) => Number(b.required) - Number(a.required))
  const blocked = missing.some((check) => check.required)
  const published = !!entry.publishedAt
  return (
    <SideSheet
      title="Kiểm tra và công bố"
      about="Việc còn lại, thay đổi chưa công bố và các ván chờ xuất bản"
      width="wide"
      meta={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {published ? (
            <>
              <span>
                Công bố lần cuối <LocalTime value={entry.publishedAt} />
              </span>
              <a
                className="inline-flex items-center gap-1 underline"
                href={`${publicSite}/competitions/${entry.id}`}
                target="_blank"
                rel="noreferrer"
              >
                Xem trang công khai <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </>
          ) : (
            "Chưa công bố"
          )}
        </span>
      }
      onClose={onClose}
      footer={
        access.canPublish ? (
          <div className="flex items-center justify-between gap-2 max-sm:flex-col-reverse max-sm:items-stretch">
            {published ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                disabled={ws.busy}
                onClick={onWithdraw}
              >
                Gỡ khỏi trang công khai
              </Button>
            ) : (
              <span className="max-sm:hidden" />
            )}
            <Button
              type="button"
              disabled={ws.busy || blocked || (ws.dirty && !access.canWrite)}
              title={blocked ? "Còn mục bắt buộc chưa xong" : undefined}
              onClick={onPublish}
            >
              <Send aria-hidden /> {published ? "Cập nhật bản công bố" : "Công bố giải đấu"}
            </Button>
          </div>
        ) : (
          <p className="type-meta">Tài khoản của bạn chưa có quyền công bố.</p>
        )
      }
    >
      <DataChecksPanel ws={ws} record={record} found={found} missing={missing} />
      {pending.length > 0 && (
        <SheetSection title="Thay đổi chưa công bố" meta={pending.length}>
          <ul className="space-y-1 px-5 pb-3">
            {pending.slice(0, SHOWN_CHANGES).map((change, index) => (
              <li key={index} className="type-body">
                {change.text}
              </li>
            ))}
            {pending.length > SHOWN_CHANGES && (
              <li className="type-meta">và {pending.length - SHOWN_CHANGES} thay đổi khác</li>
            )}
          </ul>
        </SheetSection>
      )}
      <PublishGames ws={ws} />
      <ContentChecksPanel ws={ws} />
    </SideSheet>
  )
}
