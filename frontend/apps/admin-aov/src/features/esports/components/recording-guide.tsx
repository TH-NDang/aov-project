import { useState } from "react"
import { BookOpen } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/dialog"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { cn } from "@aov/ui/lib/utils"
import {
  READER_CHECKED_ON,
  READER_STATUS,
  RECORDING_ERAS,
  RECORDING_RULES,
  eraOf,
  type ReaderState,
  type RecordingEra,
} from "../model/recording-eras"

const READER_WORDS: Record<ReaderState, string> = {
  done: "Đủ",
  partial: "Một phần",
  todo: "Chưa",
  none: "Không cần",
}

const READER_TONES: Record<ReaderState, string> = {
  done: "bg-(--aov-success-soft) text-(--aov-success)",
  partial: "bg-(--aov-warning-soft) text-(--aov-warning)",
  todo: "border text-muted-foreground",
  none: "text-muted-foreground",
}

function ReaderMark({ state }: { state: ReaderState }) {
  return (
    <span className={cn("type-label inline-block rounded px-1.5", READER_TONES[state])}>{READER_WORDS[state]}</span>
  )
}

/** What each period records, the rules of every period and how far the video reader gets in each. */
function RecordingGuide({ current }: { current: RecordingEra | null }) {
  return (
    <div className="space-y-6">
      <section className="space-y-3" aria-labelledby="recording-guide-eras">
        <h3 id="recording-guide-eras" className="type-section-title">
          Mỗi giai đoạn ghi gì
        </h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {RECORDING_ERAS.map((era, index) => (
            <div
              key={era.id}
              data-era={era.id}
              aria-current={era.id === current?.id ? "true" : undefined}
              className={cn("space-y-2 rounded-lg border p-3", era.id === current?.id && "border-foreground")}
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="type-body">{era.label}</strong>
                {era.id === current?.id && (
                  <span className="type-label rounded bg-foreground px-1.5 text-background">Giải này</span>
                )}
              </div>
              <div>
                <p className="type-label text-muted-foreground">{index === 0 ? "Cần ghi" : "Thêm so với trước"}</p>
                <ul className="type-body list-disc space-y-0.5 pl-4">
                  {era.adds.map((part) => (
                    <li key={part}>{part}</li>
                  ))}
                </ul>
              </div>
              <p className="type-meta">Không ghi: {era.skips.join(", ")}.</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2" aria-labelledby="recording-guide-rules">
        <h3 id="recording-guide-rules" className="type-section-title">
          Quy ước chung
        </h3>
        <ul className="type-body list-disc space-y-1 pl-4">
          {RECORDING_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2" aria-labelledby="recording-guide-reader">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 id="recording-guide-reader" className="type-section-title">
            Máy đọc video đã làm được
          </h3>
          <span className="type-meta">Cập nhật {formatCalendarDate(READER_CHECKED_ON)}</span>
        </div>
        <div className="overflow-x-auto rounded-lg border">
          <table className="type-body w-full min-w-[40rem] border-collapse">
            <thead>
              <tr className="border-b bg-muted/50 text-left">
                <th scope="col" className="type-label px-3 py-2">
                  Phần
                </th>
                {RECORDING_ERAS.map((era) => (
                  <th
                    key={era.id}
                    scope="col"
                    className={cn("type-label px-3 py-2", era.id === current?.id && "bg-muted")}
                  >
                    {era.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {READER_STATUS.map((row) => (
                <tr key={row.part} className="align-top">
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    {row.part}
                  </th>
                  {RECORDING_ERAS.map((era) => {
                    const cell = row.cells[era.id]
                    return (
                      <td
                        key={era.id}
                        data-state={cell.state}
                        className={cn("space-y-0.5 px-3 py-2", era.id === current?.id && "bg-muted/50")}
                      >
                        <ReaderMark state={cell.state} />
                        {cell.note && <p className="type-meta">{cell.note}</p>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="type-meta">
          Phần máy đọc là bản nháp chờ người kiểm; ô đã có dữ liệu không bị đổi. Phần chưa đọc được thì ghi tay.
        </p>
      </section>
    </div>
  )
}

/** Opens the whole guide: what each period records, the rules of every period and how far the video reader gets. */
export function RecordingGuideButton({ year }: { year: number | null }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="-ml-2"
        aria-label="Quy ước ghi ván theo năm"
        title="Quy ước ghi ván theo năm"
        onClick={() => setOpen(true)}
      >
        <BookOpen aria-hidden />
        <span className="lsb-words">Quy ước theo năm</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="block max-h-[85svh] overflow-y-auto sm:max-w-4xl">
          <DialogTitle className="mb-1">Ghi ván theo năm của giải</DialogTitle>
          <DialogDescription className="mb-5">
            Mỗi giai đoạn cần ghi gì, giai đoạn sau thêm gì, và máy đọc video đã làm được đến đâu.
          </DialogDescription>
          <RecordingGuide current={year == null ? null : eraOf(year)} />
        </DialogContent>
      </Dialog>
    </>
  )
}

/**
 * The period of a tournament and what its games record, with the whole guide a click away. `year` is the tournament's
 * (see `recordingYear`).
 */
export function RecordingEraNote({ year, className }: { year: number | null; className?: string }) {
  const era = year == null ? null : eraOf(year)
  return (
    <div className={cn("space-y-0.5 rounded-lg bg-muted/50 px-3 py-2", className)} data-era={era?.id ?? "unknown"}>
      <div className="flex items-center justify-between gap-2">
        <strong className="type-body min-w-0">
          {era ? `Giải năm ${year}: giai đoạn ${era.label.toLocaleLowerCase("vi")}` : "Chưa rõ năm của giải"}
        </strong>
        <RecordingGuideButton year={year} />
      </div>
      <p className="type-meta">
        {era ? era.summary : "Ghi đủ các mục. Đặt năm cho giải để biết mục nào không cần ghi."}
      </p>
    </div>
  )
}
