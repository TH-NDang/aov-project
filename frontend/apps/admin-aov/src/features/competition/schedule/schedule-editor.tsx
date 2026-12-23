import type { ReactNode } from "react"
import type { CompetitionStage } from "@aov/community-contracts"
import { CalendarClock, ClipboardPen, PencilLine } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { cn } from "@aov/ui/lib/utils"
import { takesScore, type MatchFacts } from "../model/schedule-model"
import type { Workspace } from "../workspace/parts"
import { DraftFooter, SideSheet } from "../workspace/side-sheet"
import { QuickResults } from "./quick-results"
import { QuickTimes } from "./quick-times"

export type EditMode = "results" | "times"

/** An editor open beside the schedule: what it does, and the round of a league it keeps to (a box key), if any. */
export type Editing = { mode: EditMode; round?: string }

/** What a stage's view needs to offer the editors and show the one open. */
export type StageEditing = {
  editing?: Editing
  onEdit: (next: Editing | null) => void
  /** The open editor over the matches of `keys` (every match shown when null), named by `title`. */
  editor: (keys: ReadonlySet<string> | null, title: string) => ReactNode
}

export const editTitle = (mode: EditMode, what?: string) =>
  `${mode === "results" ? "Nhập kết quả" : "Xếp lịch"}${what ? `: ${what}` : ""}`

/** The editor of results or of the schedule, beside the rounds or the drawing it was asked for on. */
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
  return (
    <SideSheet
      title={title}
      about={mode === "results" ? "Nhập tỷ số và video của các trận" : "Đặt giờ, vòng và hai đội của các trận"}
      width="table"
      meta={`${mode === "results" ? rows.filter(takesScore).length : rows.length} trận`}
      onClose={onClose}
      footer={mode === "times" && <DraftFooter ws={ws} onClose={onClose} />}
    >
      {mode === "results" ? (
        <QuickResults ws={ws} rows={rows} onDirtyChange={onDirtyChange} />
      ) : (
        <QuickTimes ws={ws} stage={stage} shown={rows.map((row) => row.match)} />
      )}
    </SideSheet>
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
  more,
}: {
  editing?: Editing
  onEdit: (next: Editing | null) => void
  /** The round they keep to, a box key; the whole stage when absent. */
  round?: string
  /** What they act on, for their names. */
  what?: string
  menu?: boolean
  /** Further items of the menu. */
  more?: ReactNode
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
            size={round ? "icon-xs" : "icon"}
            className={cn("shrink-0 text-muted-foreground hover:text-foreground", round && "size-7")}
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
          {more}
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
