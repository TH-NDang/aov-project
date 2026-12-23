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
export interface QueueRead {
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
  /** Names an entry for its tick; entries can only be ticked when it is given. */
  tickLabel?: (row: T) => string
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
    tick: tickLabel && current ? () => queue.tick(current) : undefined,
    undo: queue.undoLast,
    grid: look === "grid",
  })

  if (read.isPending) return <LoadingState className="tdy-alone" />
  if (read.isLoadingError)
    return <ErrorState className="tdy-alone" error={read.error} onRetry={() => void read.refetch()} />

  return (
    <div ref={root} className="tdy-panes" data-look={look} data-open={(view.opened && !!current) || undefined}>
      <section className="tdy-list-pane" aria-label={label}>
        {lead && <div className="tdy-lead">{lead}</div>}
        {!items.length && (
          <p role="status" className="tdy-empty type-body">
            <CircleCheck aria-hidden className="size-7" />
            {empty}
          </p>
        )}
        <ul ref={list} className="tdy-list">
          {items.slice(0, shown).map((entry, index) => (
            <li key={keyOf(entry)} className="tdy-row" data-current={keyOf(entry) === openKey || undefined}>
              {tickLabel && (
                <label className="tdy-tick">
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
                className="tdy-row-button"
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
      <section ref={pane} className="tdy-detail-pane" aria-label="Mục đang mở">
        {view.opened && current && (
          <div className="tdy-back">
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
          <div key={openKey} className="tdy-detail">
            {detail(current)}
          </div>
        )}
      </section>
    </div>
  )
}
