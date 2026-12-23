import { useEffect, useRef, type ReactNode } from "react"
import { Check } from "lucide-react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { cn } from "@aov/ui/lib/utils"
import { stageProgress, type CheckState } from "./model"
import { Chip, type Workspace } from "./parts"

/**
 * The stages of the tournament in playing order, then its final places: what the matches tab shows. `left` counts
 * what a filter leaves in each stage, in place of its scores.
 */
export function StageRail({
  ws,
  final,
  current,
  left,
  onStage = (code) => ws.go("schedule", { stage: code }),
}: {
  ws: Workspace
  /** How far the final places are. */
  final: CheckState
  /** The code of the stage on screen, or "final". */
  current: string
  left?: (code: string) => number
  onStage?: (code: string) => void
}) {
  const compact = usePageLayout() === "compact"
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = rail.current
    const tab = row?.querySelector<HTMLElement>("[aria-selected=true]")
    if (!row || !tab) return
    const start = tab.offsetLeft - row.offsetLeft
    if (start < row.scrollLeft || start + tab.offsetWidth > row.scrollLeft + row.clientWidth)
      row.scrollTo({ left: start - 8 })
  }, [current])
  const item = (key: string, name: string, mark: ReactNode, open: () => void) => (
    <button
      key={key}
      type="button"
      role="tab"
      aria-selected={current === key}
      onClick={open}
      className={cn(
        "type-body flex h-8 shrink-0 items-center gap-2 rounded px-3 whitespace-nowrap",
        compact && "h-9",
        current === key ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {name}
      {mark}
    </button>
  )
  return (
    <div
      ref={rail}
      className={cn(
        "flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-md border bg-card p-0.5 [scrollbar-width:none]",
        compact && "w-full",
      )}
      role="tablist"
      aria-label="Giai đoạn"
    >
      {ws.plan.stages.map((stage) => {
        const progress = stageProgress(stage.code, ws.plan, ws.resolved)
        const waiting = left?.(stage.code)
        return item(
          stage.code,
          stage.name,
          waiting == null ? (
            <Count done={progress.total > 0 && progress.scored === progress.total}>
              {progress.scored}/{progress.total}
            </Count>
          ) : (
            <Count done={!waiting}>{waiting}</Count>
          ),
          () => onStage(stage.code),
        )
      })}
      {item(
        "final",
        "Chung cuộc",
        final === "ok" ? (
          <Check className="size-4 text-(--aov-success)" role="img" aria-label="Đã đủ thứ hạng" />
        ) : final === "todo" ? (
          <Chip tone="warn">Chưa đủ</Chip>
        ) : null,
        () => ws.go("final"),
      )}
    </div>
  )
}

/** How far a stage is, beside its name. */
function Count({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <span className={cn("text-xs tabular-nums", done ? "text-(--aov-success)" : "text-(--aov-warning)")}>
      {children}
    </span>
  )
}
