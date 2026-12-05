import { useEffect, useRef, type ReactNode } from "react"
import type { CompetitionStage } from "@aov/community-contracts"
import { CalendarClock, ClipboardPen, PencilLine } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { matchPasses, type MatchFacts } from "../model/schedule-model"
import type { Workspace } from "../workspace/parts"
import { QuickResults } from "./quick-results"
import { QuickTimes } from "./quick-times"

export type EditMode = "results" | "times"

/** An editor open over the schedule: what it does, and the round of a league it keeps to (a box key), if any. */
export type Editing = { mode: EditMode; round?: string }

/** What a stage's view needs to offer the editors and show the one open. */
export type StageEditing = {
  editing?: Editing
  onEdit: (next: Editing | null) => void
  /** The open editor over the matches of `keys` (every match shown when null), named by `title`. */
  editor: (keys: ReadonlySet<string> | null, title: string) => ReactNode
}

export const editTitle = (mode: EditMode, what?: string) =>
  `${mode === "results" ? "Nhập kết quả" : "Xếp lịch"}${what ? ` · ${what}` : ""}`

/**
 * The editor of results or of the schedule, over the matches it is given and in place where it was asked for: above
 * the rounds of a league or the drawing of a bracket. It comes into view when it opens.
 */
export function ScheduleEditor({
  ws,
  stage,
  mode,
  rows,
  title,
  onDirtyChange,
  onClose,
}: {
  ws: Workspace
  stage: CompetitionStage
  mode: EditMode
  rows: MatchFacts[]
  title: string
  onDirtyChange: (dirty: boolean) => void
  onClose: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollIntoView?.({ block: "nearest" })
  }, [])
  return (
    <div ref={box} className="min-w-0 scroll-mt-24">
      {mode === "results" ? (
        <QuickResults
          ws={ws}
          rows={rows}
          waiting={rows.filter((row) => matchPasses(row, "NOT_OPEN")).length}
          title={title}
          onDirtyChange={onDirtyChange}
          onClose={onClose}
        />
      ) : (
        <QuickTimes ws={ws} stage={stage} shown={rows.map((row) => row.match)} title={title} onClose={onClose} />
      )}
    </div>
  )
}

/**
 * The two ways to work on what a part of the schedule shows: enter its results, or arrange its matches. Written out on
 * a stage; folded into one pencil with a short menu on a round, where room is short.
 */
export function EditButtons({
  editing,
  onEdit,
  round,
  what,
  menu,
}: {
  editing?: Editing
  onEdit: (next: Editing | null) => void
  /** The round they keep to, a box key; the whole stage when absent. */
  round?: string
  /** What they act on, for their names. */
  what?: string
  menu?: boolean
}) {
  const on = (mode: EditMode) => editing?.mode === mode && editing.round === round
  const pick = (mode: EditMode) => onEdit(on(mode) ? null : { mode, round })
  const ways = [
    ["results", ClipboardPen, "Nhập kết quả"],
    ["times", CalendarClock, "Xếp lịch"],
  ] as const
  if (menu)
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant={editing && editing.round === round ? "secondary" : "ghost"}
            size="icon-xs"
            className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={`Sửa ${what ?? ""}`.trim()}
            title={`Sửa ${what ?? ""}`.trim()}
          >
            <PencilLine aria-hidden className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {ways.map(([mode, Icon, text]) => (
            <DropdownMenuItem key={mode} onSelect={() => pick(mode)}>
              <Icon aria-hidden />
              {on(mode) ? `Đóng ${text.toLowerCase()}` : editTitle(mode, what)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  return (
    <span className="flex shrink-0 items-center gap-1">
      {ways.map(([mode, Icon, text]) => (
        <Button
          key={mode}
          type="button"
          variant={on(mode) ? "secondary" : "outline"}
          size="sm"
          aria-pressed={on(mode)}
          title={editTitle(mode, what)}
          onClick={() => pick(mode)}
        >
          <Icon aria-hidden />
          {text}
        </Button>
      ))}
    </span>
  )
}
