import { useRef, type ReactNode } from "react"
import { ChevronLeft, CircleCheck } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useContentTop } from "@aov/ui/hooks/use-content-top"
import { ErrorState, LoadingState } from "@/components/query-state"
import { formatNumber } from "@/lib/text"
import type { useDetailOpen } from "@/hooks/use-detail-open"
import { useQueueKeys } from "./use-queue-keys"
import type { WorkQueue } from "./use-work-queue"
import "./queue-panes.css"

/** The part of a query the panes read: whether the list is on its way, and how it failed. */
interface QueueRead {
  isPending: boolean
  isLoadingError: boolean
  error: unknown
  refetch: () => unknown
}

interface QueuePanesProps<T> {
  queue: WorkQueue<T>
  view: ReturnType<typeof useDetailOpen>
  read: QueueRead
  /** What the list holds, for its label and the way back to it on a phone. */
  label: string
  /** Said when nothing waits any more. */
  empty: string
  /** `grid` for entries told apart by their picture. */
  look?: "list" | "grid"
  /** Filters, or what can be done with the ticked entries; it stays above the list. */
  lead?: ReactNode
  /** What is read before the list on a phone, where the page beside it is a step away; it scrolls with the list. */
  front?: ReactNode
  /** Names an entry for its tick; an entry without a name cannot be ticked. */
  tickLabel?: (row: T) => string | undefined
  row: (row: T) => ReactNode
  detail: (row: T) => ReactNode
  /** How many entries are drawn; the rest come as the list scrolls. */
  shown?: number
  /** How many entries wait in all, when the list has not read them to the end; the ones read by default. */
  total?: number
  loader?: Parameters<typeof InfiniteScroll>[0]["query"]
}

/** A list of waiting work beside the entry that is open; on a phone the two take turns. */
export function QueuePanes<T>({
  queue,
  view,
  read,
  label,
  empty,
  look = "list",
  lead,
  front,
  tickLabel,
  row,
  detail,
  shown = queue.items.length,
  total = queue.items.length,
  loader,
}: QueuePanesProps<T>) {
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const pane = useRef<HTMLElement>(null)
  const { items, current, at, keyOf } = queue
  const openKey = current ? keyOf(current) : undefined
  useContentTop(pane, openKey)
  useQueueKeys(root, list, {
    move: (by) => {
      const next = Math.min(Math.max(at + by, 0), items.length - 1)
      queue.open(next)
      const button = list.current?.children[next]?.querySelector<HTMLElement>("[data-queue-row]")
      button?.focus({ preventScroll: true })
      button?.closest("li")?.scrollIntoView({ block: "nearest" })
    },
    tick: current && tickLabel?.(current) ? () => queue.tick(current) : undefined,
    undo: queue.undoLast,
    grid: look === "grid",
  })

  return (
    <div ref={root} className="que-panes" data-look={look} data-open={(view.opened && !!current) || undefined}>
      <section className="que-list-pane" aria-label={label}>
        {lead && <div className="que-lead">{lead}</div>}
        {front}
        {read.isPending ? (
          <LoadingState className="que-note" />
        ) : read.isLoadingError ? (
          <ErrorState className="que-note" error={read.error} onRetry={() => void read.refetch()} />
        ) : (
          !items.length && (
            <p role="status" className="que-empty type-body">
              <CircleCheck aria-hidden className="size-7" />
              {empty}
            </p>
          )
        )}
        <ul ref={list} className="que-list">
          {items.slice(0, shown).map((entry, index) => (
            <li key={keyOf(entry)} className="que-row" data-current={keyOf(entry) === openKey || undefined}>
              {tickLabel?.(entry) && (
                <label className="que-tick">
                  <Checkbox
                    checked={queue.isTicked(entry)}
                    aria-label={tickLabel(entry)}
                    onCheckedChange={() => queue.tick(entry)}
                  />
                </label>
              )}
              <button
                type="button"
                data-queue-row
                aria-current={keyOf(entry) === openKey ? "true" : undefined}
                className="que-row-button"
                onClick={() => {
                  queue.open(index)
                  view.show()
                }}
              >
                {row(entry)}
              </button>
            </li>
          ))}
        </ul>
        {loader && <InfiniteScroll query={loader} label="Đang tải thêm" />}
      </section>
      <section ref={pane} className="que-detail-pane" aria-label="Mục đang mở">
        {view.opened && current && (
          <div className="que-back">
            <Button type="button" variant="ghost" size="sm" onClick={view.close}>
              <ChevronLeft aria-hidden /> {label}
            </Button>
            <span className="type-meta tabular-nums">
              {formatNumber(at + 1)}/{formatNumber(total)}
            </span>
          </div>
        )}
        {/* Another entry starts from its own choices, never from those made for the one before. */}
        {current && (!view.compact || view.opened) && (
          <div key={openKey} className="que-detail">
            {detail(current)}
          </div>
        )}
      </section>
    </div>
  )
}
