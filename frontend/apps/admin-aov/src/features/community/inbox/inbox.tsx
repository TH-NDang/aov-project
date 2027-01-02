import { BadgeCheck, Flag, PencilLine, TvMinimalPlay } from "lucide-react"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { LocalTime } from "@aov/ui/components/local-time"
import { ErrorState } from "@/components/query-state"
import { QueuePanes } from "@/components/work-queue/queue-panes"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { useSearchParam } from "@/hooks/use-search-param"
import { feedbackApi } from "../api/feedback-api"
import { pageApi } from "../api/page-api"
import { ChannelDetail } from "./channel-detail"
import { ClaimDetail } from "./claim-detail"
import { FeedbackDetail } from "./feedback-detail"
import {
  entryLines,
  inboxError,
  KIND_NAMES,
  reportedName,
  suggestedName,
  type InboxEntry,
  type InboxKind,
} from "./inbox-model"
import { ReportDetail } from "./report-detail"
import type { Inbox } from "./use-inbox"
import "./inbox.css"

const SHORT_DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric" }
const KINDS = Object.keys(KIND_NAMES) as InboxKind[]
const ICONS = { claim: BadgeCheck, channel: TvMinimalPlay, report: Flag, feedback: PencilLine }
const keyOf = (entry: InboxEntry) => entry.key

/** One list of everything people wait to hear back about, whoever sent it; an answer opens the next one. */
export function InboxPart({ inbox }: { inbox: Inbox }) {
  const [kindParam, setKind] = useSearchParam("kind")
  const kind = KINDS.find((known) => known === kindParam)
  const view = useDetailOpen()
  const queue = useWorkQueue({
    rows: kind ? inbox.entries.filter((entry) => entry.kind === kind) : inbox.entries,
    keyOf,
    refresh: inbox.refresh,
    listKey: kind,
    errorText: inboxError,
  })
  const counted = KINDS.map((known) => ({
    kind: known,
    count: inbox.entries.filter((entry) => entry.kind === known).length,
  })).filter(({ kind: known, count }) => count > 0 || known === kind)

  // One service answered and the other did not: what came is there to work on.
  const partly = inbox.isError && inbox.entries.length > 0

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={{ ...inbox, isLoadingError: inbox.isError && !inbox.entries.length }}
      label="Chờ trả lời"
      empty="Không còn gì chờ trả lời"
      lead={
        (partly || counted.length > 1) && (
          <>
            {partly && <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} />}
            <FilterTabs label="Lọc theo loại" className="cmp-strip">
              <FilterTab active={!kind} count={inbox.entries.length} onClick={() => setKind(null)}>
                Tất cả
              </FilterTab>
              {counted.map((entry) => (
                <FilterTab
                  key={entry.kind}
                  active={entry.kind === kind}
                  count={entry.count}
                  onClick={() => setKind(entry.kind)}
                >
                  {KIND_NAMES[entry.kind]}
                </FilterTab>
              ))}
            </FilterTabs>
          </>
        )
      }
      row={(entry) => {
        const Icon = ICONS[entry.kind]
        const { name, line } = entryLines(entry)
        return (
          <>
            <Icon aria-label={KIND_NAMES[entry.kind]} className="inb-soft size-5 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="type-body line-clamp-1">{name}</span>
              <span className="type-meta line-clamp-1">{line}</span>
            </span>
            <span className="type-meta tabular-nums">
              <LocalTime value={entry.at} format={SHORT_DAY} />
            </span>
          </>
        )
      }}
      detail={(entry) => {
        if (entry.kind === "claim")
          return (
            <ClaimDetail
              claim={entry.claim}
              onAnswer={(approve, text) =>
                queue.run({
                  items: [entry],
                  done: approve
                    ? `${entry.claim.name} đã là đại diện của ${entry.claim.pageName}`
                    : `Đã từ chối yêu cầu của ${entry.claim.name}`,
                  write: async () => {
                    await pageApi.decide(entry.claim, approve, text)
                    return {}
                  },
                })
              }
            />
          )
        if (entry.kind === "channel") {
          const first = entry.suggestions[0]!
          const name = suggestedName(first)
          return (
            <ChannelDetail
              key={entry.key}
              entry={entry}
              onAnswer={(answer) =>
                queue.run({
                  items: [entry],
                  done: !answer.approve
                    ? `Đã từ chối kênh của ${name}`
                    : first.pageId
                      ? `Đã gắn kênh vào trang ${name}`
                      : `Đã tạo trang ${answer.page?.name ?? name}`,
                  write: async () => {
                    // The service gives everyone who sent this channel the same answer.
                    await pageApi.answerChannel(first.id, answer)
                    return {}
                  },
                })
              }
            />
          )
        }
        if (entry.kind === "report")
          return (
            <ReportDetail
              entry={entry}
              onAnswer={(hide, text) =>
                queue.run({
                  items: [entry],
                  done: hide ? `Đã ẩn: ${reportedName(entry.reports[0]!)}` : "Đã đóng báo cáo",
                  write: async () => {
                    // The first one takes the post down; the others only close.
                    for (const [at, report] of entry.reports.entries())
                      await pageApi.resolve(report.id, text, hide && at === 0)
                    return {}
                  },
                })
              }
            />
          )
        const { feedback } = entry
        return (
          <FeedbackDetail
            feedback={feedback}
            onDone={() =>
              queue.run({
                items: [entry],
                done: `Đã xử lý góp ý của ${feedback.name}`,
                write: async () => {
                  await feedbackApi.resolve(feedback.id)
                  return { undo: async () => void (await feedbackApi.reopen(feedback.id)) }
                },
              })
            }
          />
        )
      }}
    />
  )
}
