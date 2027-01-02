import { ExternalLink, Pencil, UserRound } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import { publicSite } from "../api/page-api"
import { AnswerChoice, useAnswer } from "./answer-choice"
import { CONTENT_OUTCOMES, PAGE_OUTCOMES } from "./answers"
import { EntryHead } from "./entry-head"
import { KIND_NAMES, reportedName, reportedPath, type ReportEntry } from "./inbox-model"

const DAY: Intl.DateTimeFormatOptions = { dateStyle: "short" }

/** What was reported, in full, with everybody's reason for it. One answer settles every report on it. */
export function ReportDetail({
  entry,
  onAnswer,
}: {
  entry: ReportEntry
  onAnswer: (hide: boolean, text: string) => void
}) {
  const answer = useAnswer()
  const [first] = entry.reports
  const { pageId, pageName, reportedContent } = first!
  const path = reportedPath(first!)
  return (
    <>
      <div className="que-detail-body">
        <EntryHead kind={KIND_NAMES.report} title={reportedName(first!)} at={entry.at} />
        {path && (
          <blockquote className="inb-quote type-body">
            {reportedContent || <span className="inb-soft">Bài không có chữ.</span>}
            {pageName && pageId && (
              <footer className="type-meta">
                Trên trang <Link to={`/pages/${pageId}`}>{pageName}</Link>
              </footer>
            )}
          </blockquote>
        )}
        <section className="grid gap-1" aria-label="Người báo cáo viết">
          <h3 className="type-label inb-soft">Người báo cáo viết</h3>
          <ul className="inb-reports">
            {entry.reports.map((report) => (
              <li key={report.id}>
                <UserRound aria-hidden className="size-4" />
                <span className="type-body">{report.reason}</span>
                {entry.reports.length > 1 && (
                  <span className="type-meta tabular-nums">
                    <LocalTime value={report.createdAt} format={DAY} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
        <AnswerChoice answer={answer} outcomes={path ? CONTENT_OUTCOMES : PAGE_OUTCOMES} />
      </div>
      <QueueFoot
        main={{
          label: answer.outcome?.label ?? "Chọn lý do",
          disabled: !answer.outcome || !answer.text,
          onClick: () => onAnswer(answer.outcome?.key === "yes", answer.text),
        }}
      >
        {!path && pageId && (
          <Button asChild variant="ghost">
            <Link to={`/pages/${pageId}`}>
              <Pencil aria-hidden /> Sửa hồ sơ
            </Link>
          </Button>
        )}
        {path && (
          <Button asChild variant="ghost">
            <a href={`${publicSite}${path}`} target="_blank" rel="noreferrer">
              Mở trên Stream <ExternalLink aria-hidden />
            </a>
          </Button>
        )}
      </QueueFoot>
    </>
  )
}
