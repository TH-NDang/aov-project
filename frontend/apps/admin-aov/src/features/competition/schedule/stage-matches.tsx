import { useMemo, useState, type ReactNode } from "react"
import type { CompetitionStage, PlannedMatch } from "@aov/community-contracts"
import { GitBranch, List, Wrench } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Segmented } from "@/components/segmented"
import { boxParts } from "../model/round-boxes"
import { swissSheet } from "../model/swiss-sheet"
import { groupMatches } from "../workspace/model"
import { Chip, type Workspace } from "../workspace/parts"
import { PlanBracket } from "../workspace/plan-bracket"
import { MatchGroups } from "./match-groups"
import { boxTitle, RoundBoxGrid } from "./round-box-grid"
import { EditButtons, editTitle, type StageEditing } from "./schedule-editor"
import { SeedsSheet, stageSeeds } from "./seeds"
import { StandingsPanel } from "./standings-panel"
import { SwissSheetView } from "./swiss-sheet"

type StageProps = {
  ws: Workspace
  stage: CompetitionStage
  /** Every match of the stage. */
  matches: PlannedMatch[]
  /** Those the filters let through. */
  shown: PlannedMatch[]
  narrowed: boolean
  /** The key of the match that is open, and what opens another. */
  focus?: string
  onOpen: (key: string) => void
  /** The tables to enter results and arrange matches, opened over the stage or one of its rounds. */
  edit: StageEditing
  /** Opens what else works on the stage's schedule; absent while nothing there has work. */
  openTools?: () => void
  /** The line over the matches: the stages and the filters, with what the shape of the stage adds at its end. */
  bar: (actions?: ReactNode) => ReactNode
}

/** The tables to enter results and arrange matches, then the other tools of the schedule; a phone holds all in a menu. */
function StageTools({ stage, edit, openTools }: Pick<StageProps, "stage" | "edit" | "openTools">) {
  const compact = usePageLayout() === "compact"
  const about = "Công cụ lịch: tạo lịch, nối nhánh, tạo trận"
  return (
    <>
      <EditButtons
        editing={edit.editing}
        onEdit={edit.onEdit}
        what={stage.name}
        menu={compact}
        more={
          openTools && (
            <DropdownMenuItem onSelect={openTools}>
              <Wrench aria-hidden /> Công cụ lịch
            </DropdownMenuItem>
          )
        }
      />
      {!compact && openTools && (
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Công cụ lịch"
          aria-haspopup="dialog"
          title={about}
          onClick={openTools}
        >
          <Wrench aria-hidden />
        </Button>
      )}
    </>
  )
}

/**
 * A league's stage on one page, as Stream lays it out: its table, then its schedule by round. Every match stays one
 * tap away from its sheet, and the filters above narrow the rounds. Results and the schedule are worked on over the
 * whole stage from the head of its rounds, or over one round from its box; the table opens beside the rounds.
 */
export function LeagueMatches({ ws, stage, matches, shown, focus, onOpen, edit, openTools, bar }: StageProps) {
  const { timezone } = ws.plan
  const parts = useMemo(
    () => boxParts(stage, matches, timezone, ws.resolved, new Set(shown.map((match) => match.key))),
    [stage, matches, shown, timezone, ws.resolved],
  )
  const { editing } = edit
  // A round asked for that the filters leave out opens the table over every match shown.
  const round = editing?.round
    ? parts.flatMap((part) => part.boxes).find((box) => box.key === editing.round)
    : undefined
  const editable = ws.canEdit && matches.length > 0
  return (
    <div className="grid min-w-0 gap-5">
      {bar()}
      <StandingsPanel ws={ws} stage={stage} />
      <section className="grid min-w-0 gap-3" aria-label="Lịch theo vòng">
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <span className="flex items-baseline gap-3">
            <h3 className="type-section-title">Lịch theo vòng</h3>
            <span className="type-meta">{shown.length} trận</span>
          </span>
          {editable && (
            <span className="flex items-center gap-1">
              <StageTools stage={stage} edit={edit} openTools={openTools} />
            </span>
          )}
        </header>
        {editing &&
          edit.editor(
            round ? new Set(round.matches.map((match) => match.key)) : null,
            editTitle(editing.mode, round ? boxTitle(round) : stage.name),
          )}
        {shown.length > 0 ? (
          <RoundBoxGrid
            key={stage.code}
            ws={ws}
            parts={parts}
            focus={focus}
            onOpen={onOpen}
            edit={editable ? edit : undefined}
            editingRound={round?.key}
          />
        ) : (
          <p className="type-body rounded-lg border border-dashed px-4 py-6 text-muted-foreground">
            {matches.length ? "Không có trận nào khớp bộ lọc." : "Giai đoạn này chưa có trận."}
          </p>
        )}
      </section>
    </div>
  )
}

export function BracketMatches({
  ws,
  stage,
  matches,
  shown,
  narrowed,
  focus,
  onOpen,
  edit,
  openTools,
  bar,
}: StageProps) {
  const compact = usePageLayout() === "compact"
  // A stage played on records is drawn as the organizer's sheet, a phone too: its columns slide sideways.
  const sheet = useMemo(() => swissSheet(ws.plan, stage, ws.resolved), [ws.plan, stage, ws.resolved])
  // A phone too opens on the drawing, as Stream's does: its rounds slide sideways.
  const drawing = sheet ? "swiss" : "bracket"
  const view = ws.focus.view === "list" ? "list" : drawing
  const setView = (next: string) => ws.keep({ view: next === drawing ? undefined : next })
  const selected = focus ?? null
  const seeds = stageSeeds(matches)
  const open = seeds.filter((seed) => !ws.plan.playoffSeeds[seed]).length
  const [seeding, setSeeding] = useState(false)
  return (
    <div className="space-y-4">
      {bar(
        <>
          {seeds.length > 0 && (
            <Button
              type="button"
              variant={open && ws.canEdit ? "outline" : "ghost"}
              size="sm"
              aria-haspopup="dialog"
              onClick={() => setSeeding(true)}
            >
              Hạt giống
              {open > 0 && (
                <Chip tone="warn">
                  {seeds.length - open}/{seeds.length}
                </Chip>
              )}
            </Button>
          )}
          {ws.canEdit && matches.length > 0 && <StageTools stage={stage} edit={edit} openTools={openTools} />}
          {!narrowed && <ViewChoice compact={compact} drawing={drawing} view={view} onView={setView} />}
        </>,
      )}
      {edit.editing && edit.editor(null, editTitle(edit.editing.mode, stage.name))}
      <section className="min-w-0" aria-label={stage.name}>
        {!shown.length ? (
          <p className="type-body rounded-lg border border-dashed px-4 py-6 text-muted-foreground">
            {matches.length ? "Không có trận nào khớp bộ lọc." : "Giai đoạn này chưa có trận."}
          </p>
        ) : view !== drawing || narrowed ? (
          // A narrowed bracket would have holes, so a filter reads as a list.
          <MatchGroups
            ws={ws}
            groups={groupMatches(shown, ws.resolved)}
            focus={focus}
            onOpen={onOpen}
            openAll={narrowed}
            remember={`${stage.code}:round`}
          />
        ) : sheet ? (
          <SwissSheetView ws={ws} stage={stage} sheet={sheet} selected={selected} onSelect={onOpen} />
        ) : (
          <PlanBracket ws={ws} stage={stage} matches={matches} selected={selected} onSelect={onOpen} />
        )}
      </section>
      {seeding && <SeedsSheet ws={ws} matches={matches} onClose={() => setSeeding(false)} />}
    </div>
  )
}

/** The stage as a drawing or as a list; a phone has room for one button that turns it to the other. */
function ViewChoice<T extends string>({
  compact,
  drawing,
  view,
  onView,
}: {
  compact: boolean
  drawing: T
  view: T | "list"
  onView: (view: T | "list") => void
}) {
  if (!compact)
    return (
      <Segmented
        label="Cách xem"
        value={view}
        options={[
          [drawing, "Sơ đồ"],
          ["list", "Danh sách"],
        ]}
        onChange={onView}
      />
    )
  const other = view === "list" ? drawing : "list"
  const name = other === "list" ? "Xem dạng danh sách" : "Xem dạng sơ đồ"
  return (
    <Button type="button" variant="ghost" size="icon" aria-label={name} title={name} onClick={() => onView(other)}>
      {other === "list" ? <List aria-hidden /> : <GitBranch aria-hidden />}
    </Button>
  )
}
