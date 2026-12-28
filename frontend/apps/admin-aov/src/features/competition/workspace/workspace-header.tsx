import { useState, type ReactNode } from "react"
import {
  ArrowLeft,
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
import { eventMarkOf } from "@aov/ui/lib/circuit-marks"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { ThemedAvatarImage } from "@/components/themed-logo-img"
import { WayBackLink } from "@/components/way-back-link"
import { publicSite } from "@/features/community/api/page-api"
import { StatusPill, TierBadge } from "@/features/esports/components/primitives"
import { tournamentDates } from "@/features/tournaments/components/tournament-metadata"
import type { DraftChange } from "../model/plan-draft"
import { STEP_LABELS, type WorkspaceStep } from "./model"
import { Chip, type Workspace } from "./parts"
import "./workspace-head.css"

/** Where the way back leads: the list, the main event of a part, or the profile the tournament was opened from. */
export type WorkspaceBack = { label: string; to: string }

/** The tournament's name with how it stands, and the event and parts it belongs with. */
export function WorkspaceHeader({
  entry,
  back,
  actions,
  parts,
}: {
  entry: CompetitionView
  back: WorkspaceBack
  /** What acts on the tournament, on a phone; on a wider screen it stands beside the tabs. */
  actions?: ReactNode
  parts?: ReactNode
}) {
  const info = entry.content.tournament
  // A tournament with a mark drawn for it or for its circuit shows that mark, as everywhere else its logo stood.
  const mark = eventMarkOf(entry.content.circuit?.code, info.code)
  const compact = usePageLayout() === "compact"
  return (
    <header className="wsh">
      <Button asChild variant="ghost" size="icon" className="-ml-2 shrink-0">
        <WayBackLink to={back.to} aria-label={`Về ${back.label}`} title={`Về ${back.label}`}>
          <ArrowLeft aria-hidden />
        </WayBackLink>
      </Button>
      {!compact && (
        <Avatar className="wsh-logo">
          {mark ? (
            <CircuitMarkTile mark={mark} className="size-full" />
          ) : (
            <>
              <ThemedAvatarImage url={info.logoUrl} darkUrl={info.logoDarkUrl} />
              <AvatarFallback className="rounded-(--aov-radius-control)">
                <Trophy className="size-5" />
              </AvatarFallback>
            </>
          )}
        </Avatar>
      )}
      <div className="wsh-name">
        <h1 className="type-section-title">{info.name}</h1>
        <span className="wsh-facts">
          <StatusPill status={info.status} />
          <TierBadge tier={info.tier} compact />
          <span className="type-meta">{tournamentDates(info)}</span>
          {!entry.publishedAt && <Chip tone="warn">Chưa xuất bản</Chip>}
        </span>
      </div>
      {actions}
      {parts}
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
        <Send aria-hidden /> Xuất bản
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
