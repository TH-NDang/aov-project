import { useMemo } from "react"
import type { CompetitionStage, PlannedMatch } from "@aov/community-contracts"
import { Trophy } from "lucide-react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Segmented } from "@/components/segmented"
import { boxParts } from "../model/round-boxes"
import { swissSheet } from "../model/swiss-sheet"
import type { MatchPanelMode } from "../workspace/match-panel"
import { groupMatches, hasScore, matchLabel } from "../workspace/model"
import { Panel, type Workspace } from "../workspace/parts"
import { PlanBracket } from "../workspace/plan-bracket"
import { MatchDetail, MatchGroups, MatchSheet, ScoreChip, SideName } from "./match-groups"
import { boxTitle, RoundBoxGrid } from "./round-box-grid"
import { EditButtons, editTitle, type StageEditing } from "./schedule-editor"
import { SeedStrip } from "./seed-strip"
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
  /** The key of a match to open first, and what it opens with. */
  focus?: string
  focusMode?: MatchPanelMode
  /** The tables to enter results and arrange matches, opened over the stage or one of its rounds. */
  edit: StageEditing
}

/**
 * A league's stage on one page, as Stream lays it out: its table, then its schedule by round. Every match stays one
 * tap away from its sheet, and the filters above narrow the rounds. Results and the schedule are worked on over the
 * whole stage from the head of its rounds, or over one round from its box; the table opens above the rounds.
 */
export function LeagueMatches({ ws, stage, matches, shown, focus, focusMode, edit }: StageProps) {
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
  const tools = ws.canEdit && matches.length > 0
  return (
    <div className="grid min-w-0 gap-5">
      <StandingsPanel ws={ws} stage={stage} />
      <section className="grid min-w-0 gap-3" aria-label="Lịch theo vòng">
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <span className="flex items-baseline gap-3">
            <h3 className="type-section-title">Lịch theo vòng</h3>
            <span className="type-meta">{shown.length} trận</span>
          </span>
          {tools && <EditButtons editing={editing} onEdit={edit.onEdit} what={stage.name} />}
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
            focusMode={focusMode}
            edit={tools ? edit : undefined}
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

export function BracketMatches({ ws, stage, matches, shown, narrowed, focus, focusMode, edit }: StageProps) {
  const compact = usePageLayout() === "compact"
  // A stage played on records is drawn as the organizer's sheet, a phone too: its columns slide sideways.
  const sheet = useMemo(() => swissSheet(ws.plan, stage, ws.resolved), [ws.plan, stage, ws.resolved])
  // A phone reads a bracket as a list by default: the drawn one is wider than the screen.
  const usual = sheet ? "swiss" : compact ? "list" : "bracket"
  const drawing = sheet ? "swiss" : "bracket"
  const view = ws.focus.view === "list" || ws.focus.view === drawing ? ws.focus.view : usual
  // A wide screen always shows one match under the bracket: the one asked for, else the next without a score. A phone
  // shows a match only when one is picked, in a sheet over the bracket.
  const selected =
    focus ?? (compact ? null : (matches.find((match) => !hasScore(ws.resolved.get(match.key)))?.key ?? null))
  const chosen = matches.find((match) => match.key === selected)
  const usesSeeds = matches.some((match) => match.a.type === "SEED" || match.b.type === "SEED")
  // A narrowed bracket would have holes, so a filter reads as a list.
  const drawn = view === drawing && !narrowed
  const select = (key: string | null) => ws.keep({ key: key ?? undefined, match: undefined, open: undefined })
  return (
    <div className="space-y-4">
      {usesSeeds && <SeedStrip ws={ws} matches={matches} />}
      {edit.editing && edit.editor(null, editTitle(edit.editing.mode, stage.name))}
      <Panel
        title={stage.name}
        icon={Trophy}
        meta={`BO${stage.bestOf} · ${shown.length} trận`}
        action={
          <span className="flex flex-wrap items-center gap-2">
            {ws.canEdit && matches.length > 0 && (
              <EditButtons editing={edit.editing} onEdit={edit.onEdit} what={stage.name} menu={compact} />
            )}
            {!narrowed && (
              <Segmented
                label="Cách xem"
                value={view}
                options={[
                  sheet ? ["swiss", compact ? "Sơ đồ" : "Sơ đồ Swiss"] : ["bracket", compact ? "Nhánh" : "Sơ đồ nhánh"],
                  ["list", "Danh sách"],
                ]}
                onChange={(next) => ws.keep({ view: next === usual ? undefined : next })}
              />
            )}
          </span>
        }
      >
        {drawn && sheet ? (
          <SwissSheetView ws={ws} stage={stage} sheet={sheet} selected={selected} onSelect={select} />
        ) : drawn ? (
          <div className="p-4">
            {matches.length ? (
              <PlanBracket ws={ws} matches={matches} selected={selected} onSelect={select} />
            ) : (
              <p className="type-body text-muted-foreground">Giai đoạn này chưa có trận.</p>
            )}
          </div>
        ) : (
          <div className="p-3">
            <MatchGroups
              ws={ws}
              groups={groupMatches(shown, ws.resolved)}
              focus={focus}
              focusMode={focusMode}
              openAll={narrowed}
              remember={`${stage.code}:round`}
            />
          </div>
        )}
      </Panel>
      {drawn && chosen && compact && (
        <MatchSheet ws={ws} match={chosen} mode={focusMode} onClose={() => select(null)} />
      )}
      {drawn && chosen && !compact && (
        <Panel
          title={matchLabel(chosen)}
          meta={
            <>
              <SideName ws={ws} match={chosen} which="a" /> gặp <SideName ws={ws} match={chosen} which="b" /> · BO
              {chosen.bestOf}
            </>
          }
          action={<ScoreChip ws={ws} match={chosen} />}
          className="border-primary/60"
          label="Trận đang chọn"
        >
          <MatchDetail key={chosen.key} ws={ws} match={chosen} mode={chosen.key === focus ? focusMode : undefined} />
        </Panel>
      )}
    </div>
  )
}
