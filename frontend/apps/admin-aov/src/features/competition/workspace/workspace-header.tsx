import { useState, type ReactNode } from "react"
import { WayBackLink } from "@/components/way-back-link"
import {
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  Ellipsis,
  ExternalLink,
  History,
  Redo2,
  RotateCcw,
  Save,
  Send,
  Trophy,
  Undo2,
} from "lucide-react"
import type { CompetitionView } from "@aov/community-contracts"
import { Avatar, AvatarFallback } from "@aov/ui/components/avatar"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { ThemedAvatarImage } from "@/components/themed-logo-img"
import { publicSite } from "@/features/community/api/page-api"
import { StatusPill, TierBadge } from "@/features/esports/components/primitives"
import { tournamentDates } from "@/features/tournaments/components/tournament-metadata"
import type { DraftChange } from "../model/plan-draft"
import { STEP_LABELS, type WorkspaceStep } from "./model"
import { Chip, type Workspace } from "./parts"

/** Where the way back leads: the list, the main event of a part, or the profile the tournament was opened from. */
export type WorkspaceBack = { label: string; to: string }

/**
 * The tournament's name and how it stands, on one line. A phone has no room for that: the name, then how it stands with
 * `actions` beside it.
 */
export function WorkspaceHeader({
  entry,
  back,
  actions,
}: {
  entry: CompetitionView
  back: WorkspaceBack
  /** What acts on the tournament, on a phone; on a wider screen it stands beside the tabs. */
  actions?: ReactNode
}) {
  const info = entry.content.tournament
  // A season of a circuit with a drawn mark shows that mark, as everywhere else its logo stood.
  const mark = circuitMarkOf(entry.content.circuit?.code)
  const dates = tournamentDates(info)
  const compact = usePageLayout() === "compact"
  const wayBack = (
    <Button asChild variant="ghost" size="icon" className="-ml-2 shrink-0">
      <WayBackLink to={back.to} aria-label={`Về ${back.label}`} title={`Về ${back.label}`}>
        <ChevronLeft aria-hidden />
      </WayBackLink>
    </Button>
  )
  const standing = (
    <>
      <StatusPill status={info.status} />
      <TierBadge tier={info.tier} compact />
      {!entry.publishedAt && <Chip tone="warn">Chưa xuất bản</Chip>}
    </>
  )
  if (compact)
    return (
      <header className="space-y-1">
        <div className="flex min-w-0 items-center gap-1">
          {wayBack}
          <h1 className="type-section-title min-w-0">{info.name}</h1>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            {standing}
            {dates && <span className="type-meta w-full">{dates}</span>}
          </span>
          {actions}
        </div>
      </header>
    )
  return (
    <header className="flex min-w-0 items-center gap-3">
      {wayBack}
      <Avatar className="size-11 rounded-lg border bg-background">
        {mark ? (
          <CircuitMarkTile mark={mark} className="size-full" />
        ) : (
          <>
            <ThemedAvatarImage url={info.logoUrl} darkUrl={info.logoDarkUrl} />
            <AvatarFallback className="rounded-lg">
              <Trophy className="size-5" />
            </AvatarFallback>
          </>
        )}
      </Avatar>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="type-page-title min-w-0">{info.name}</h1>
        <span className="flex flex-wrap items-center gap-2">
          {standing}
          {dates && <span className="type-meta">{dates}</span>}
        </span>
      </div>
    </header>
  )
}

export type WorkspaceActions = {
  save: () => void
  discard: () => void
  /** Opens what is left to do and to publish. */
  check: () => void
  undo: () => void
  redo: () => void
  openHistory: () => void
  openCopy: () => void
}

/** Everything that acts on the whole draft, in sight on every tab: saving it, then checking and publishing it. */
export function WorkspaceToolbar({
  ws,
  notice,
  changes,
  pending,
  waiting,
  canUndo,
  canRedo,
  actions,
}: {
  ws: Workspace
  notice: string
  /** What saving would write. */
  changes: DraftChange[]
  /** How many changes readers do not see yet. */
  pending: number
  /** How many faults and gaps wait, unknown until they were looked for. */
  waiting?: number
  canUndo: boolean
  canRedo: boolean
  actions: WorkspaceActions
}) {
  const compact = usePageLayout() === "compact"
  const { entry, access, dirty, busy } = ws
  const unpublished = !entry.publishedAt || pending > 0
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <span className="type-meta" role="status">
        {busy ? "Đang ghi…" : dirty ? "" : notice}
      </span>
      {access.canWrite && dirty && !busy && <DraftChanges changes={changes} go={ws.go} />}
      {access.canWrite && (canUndo || canRedo) && (
        <span className="flex items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Hoàn tác thay đổi trong bản nháp"
            title="Hoàn tác (Ctrl+Z)"
            disabled={busy || !canUndo}
            onClick={actions.undo}
          >
            <Undo2 aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Làm lại thay đổi trong bản nháp"
            title="Làm lại (Ctrl+Shift+Z)"
            disabled={busy || !canRedo}
            onClick={actions.redo}
          >
            <Redo2 aria-hidden />
          </Button>
        </span>
      )}
      {access.canWrite && dirty && (
        <Button
          type="button"
          size={compact ? "icon" : "default"}
          disabled={busy}
          aria-label="Lưu bản nháp"
          title="Lưu bản nháp (Ctrl+S)"
          onClick={actions.save}
        >
          <Save aria-hidden /> {!compact && "Lưu bản nháp"}
        </Button>
      )}
      <Button
        type="button"
        variant={unpublished && !dirty ? "default" : "outline"}
        aria-haspopup="dialog"
        title="Việc còn phải làm, thay đổi chưa xuất bản và các ván chờ xuất bản"
        onClick={actions.check}
      >
        <Send aria-hidden /> {compact ? "Xuất bản" : "Kiểm tra và xuất bản"}
        {!!waiting && (
          <span
            aria-label={`${waiting} việc cần làm`}
            className="type-label -mr-1 grid h-5 min-w-5 place-items-center rounded-full bg-(--aov-warning-soft) px-1.5 text-(--aov-warning) tabular-nums"
          >
            {waiting}
          </span>
        )}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label="Thao tác khác của giải" title="Thao tác khác">
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {entry.publishedAt && (
            <DropdownMenuItem asChild>
              <a href={`${publicSite}/competitions/${entry.id}`} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden /> Xem trang công khai
              </a>
            </DropdownMenuItem>
          )}
          {access.canWrite && (
            <DropdownMenuItem onSelect={actions.openCopy}>
              <CopyPlus aria-hidden /> Chép thiết lập từ giải khác
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={actions.openHistory}>
            <History aria-hidden /> Lịch sử bản nháp
          </DropdownMenuItem>
          {access.canWrite && dirty && (
            <DropdownMenuItem onSelect={actions.discard}>
              <RotateCcw aria-hidden /> Bỏ thay đổi chưa lưu
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/** How many changes wait to be saved, and each of them with the step it was made in. */
function DraftChanges({ changes, go }: { changes: DraftChange[]; go: (step: WorkspaceStep) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="type-label inline-flex h-9 items-center gap-1.5 rounded-md bg-(--aov-warning-soft) px-3 text-(--aov-warning)"
        >
          {changes.length || 1} thay đổi chưa lưu
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <ul className="max-h-80 overflow-y-auto">
          {changes.map((change, index) => (
            <li key={index} className="border-b last:border-b-0">
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/60"
                onClick={() => {
                  setOpen(false)
                  go(change.step)
                }}
              >
                <span className="min-w-0 flex-1">
                  <span className="type-body block">{change.text}</span>
                  <span className="type-meta block">{STEP_LABELS[change.step]}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
