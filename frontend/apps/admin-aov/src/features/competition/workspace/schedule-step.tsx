import { useEffect, useState } from "react"
import { Wrench } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { confirmDiscard } from "@/components/confirm-dialog"
import { seriesLabel } from "@/features/esports/model/series-label"
import { filterCounts, matchFilterOf, matchPasses, type MatchFacts, type MatchFilter } from "../model/schedule-model"
import { playedOnRecords } from "../model/swiss-sheet"
import { MatchSheet } from "../schedule/match-sheet"
import { ScheduleEditor, type Editing, type StageEditing } from "../schedule/schedule-editor"
import { LinkBracket, ScheduleSetup, scheduleToolsIdle } from "../schedule/schedule-setup"
import { NeedFilter, TeamFilter } from "../schedule/schedule-toolbar"
import { BracketMatches, LeagueMatches } from "../schedule/stage-matches"
import { CheckMark } from "./content-check"
import { MatchPeople } from "./match-people"
import { isLeagueStage, layoutBracket, stageProgress, type CheckState } from "./model"
import { Notice, Panel, type Workspace } from "./parts"
import { DraftFooter, SideSheet } from "./side-sheet"
import { StageRail } from "./stage-rail"

const byTime = (a: MatchFacts, b: MatchFacts) =>
  (a.match.scheduledAt ? Date.parse(a.match.scheduledAt) : Infinity) -
    (b.match.scheduledAt ? Date.parse(b.match.scheduledAt) : Infinity) || a.match.round - b.match.round

/**
 * The schedule by stage, on one page as Stream shows it. A match picked in any view opens beside it, and so do the
 * tables to enter results or arrange matches, for the stage or the round they are for (`open` results or times, `round` a box key). A link names what to open: `match`
 * a series, `key` a planned match, `stage` a stage, `show` a list of matches with work left. What the editor changes
 * here (stage, filters, the open match or table, how a stage is shown) stays in the address without a new history
 * entry, so Back from a match's recording screen returns to the same screen and place.
 */
export function ScheduleStep({ ws, final }: { ws: Workspace; final: CheckState }) {
  const { plan, focus } = ws
  const compact = usePageLayout() === "compact"
  const focused = plan.matches.find(
    (match) => (focus.match && match.seriesId === focus.match) || (focus.key && match.key === focus.key),
  )
  const outside = focus.match && !focused ? ws.series.find((row) => row.id === focus.match) : undefined
  const filter = matchFilterOf(focus.show ?? null)
  const facts = scheduleFacts(ws)
  const wanted = facts.find((row) => matchPasses(row, filter))
  const firstOpen = plan.stages.find((stage) => {
    const progress = stageProgress(stage.code, plan, ws.resolved)
    return progress.scored < progress.total
  })
  const editing: Editing | undefined =
    ws.canEdit && (focus.open === "results" || focus.open === "times")
      ? { mode: focus.open, round: focus.round }
      : undefined
  const teamId = focus.team ?? ""
  const [setup, setSetup] = useState(false)
  const [unsaved, setUnsaved] = useState(false)
  const stageCode =
    focus.stage ??
    focused?.stageCode ??
    (filter !== "ALL" ? wanted?.match.stageCode : undefined) ??
    firstOpen?.code ??
    plan.stages.at(-1)?.code
  const stage = plan.stages.find((entry) => entry.code === stageCode) ?? plan.stages[0]
  // The stage shown first is pinned in the address, so a score entered meanwhile does not move Back to another stage.
  const pinned = stage?.code
  useEffect(() => {
    if (pinned && !focus.stage && !focus.match && !focus.key) ws.keep({ stage: pinned })
  }, [pinned, focus.stage, focus.match, focus.key, ws])

  if (!stage)
    return (
      <Notice tone="warn">
        Chưa có giai đoạn nào nên chưa tạo được lịch.{" "}
        <button type="button" className="underline" onClick={() => ws.go("format")}>
          Thiết lập thể thức
        </button>
      </Notice>
    )

  const leaving = async () =>
    !unsaved ||
    (await confirmDiscard({
      title: "Bỏ kết quả chưa lưu?",
      description: "Các tỷ số và link vừa nhập chưa được ghi.",
    }))
  const open = async (code: string) => {
    if (await leaving()) ws.keep({ stage: code, key: undefined, match: undefined, view: undefined, round: undefined })
  }
  const closeMatch = () => ws.keep({ stage: stage.code, key: undefined, match: undefined, open: undefined })
  const league = isLeagueStage(stage)
  const own = facts.filter((row) => row.match.stageCode === stage.code)
  const withTeam = own.filter(
    ({ match, row }) => !teamId || [row?.teamAId ?? match.a.teamId, row?.teamBId ?? match.b.teamId].includes(teamId),
  )
  const shown = withTeam.filter((row) => matchPasses(row, filter))
  const matches = own.map((row) => row.match)
  const teamIds = plan.entrants
    .filter((entry) => entry.status !== "WITHDRAWN")
    .map((entry) => entry.teamId)
    .filter((id) => !stage.teamIds?.length || stage.teamIds.includes(id))
  const setFilter = (next: MatchFilter) => ws.keep({ stage: stage.code, show: next === "ALL" ? undefined : next })
  const sorted = [...shown].sort(byTime)
  const edit: StageEditing = {
    editing,
    onEdit: (next) =>
      void leaving().then((ok) => ok && ws.keep({ open: next?.mode, round: next?.round, key: undefined })),
    editor: (keys, title) =>
      editing && (
        <ScheduleEditor
          key={`${editing.mode}-${stage.code}-${editing.round ?? "all"}-${filter}`}
          ws={ws}
          stage={stage}
          mode={editing.mode}
          rows={keys ? sorted.filter((row) => keys.has(row.match.key)) : sorted}
          title={title}
          onDirtyChange={setUnsaved}
          onClose={() => edit.onEdit(null)}
        />
      ),
  }
  // A stage without matches shows its tools for good: there is nothing else to show, so nothing to toggle.
  const bare = !matches.length
  // A stage played on records has no bracket to link: each round is drawn from the records of the one before.
  const loose =
    !league &&
    matches.length > 2 &&
    !layoutBracket(matches).linked &&
    !playedOnRecords(stage, plan.matches, ws.resolved)
  const setupButton = ws.canEdit && !bare && !scheduleToolsIdle(ws, stage) && (
    <Button
      type="button"
      variant={compact ? "ghost" : "outline"}
      size={compact ? "icon" : "icon-sm"}
      aria-label="Công cụ lịch"
      aria-haspopup="dialog"
      title="Công cụ lịch: tạo lịch, nối nhánh, mở nhập kết quả"
      onClick={() => setSetup(true)}
    >
      <Wrench aria-hidden />
    </Button>
  )
  const props = {
    edit,
    tools: !compact && setupButton,
    ws,
    stage,
    matches,
    shown: shown.map((row) => row.match),
    narrowed: filter !== "ALL" || !!teamId,
    focus: focused?.key,
    onOpen: (key: string) => ws.keep({ key, match: undefined, open: undefined }),
  } as const

  const stageTabs = (
    <StageRail
      ws={ws}
      final={final}
      current={stage.code}
      left={
        filter === "ALL"
          ? undefined
          : (code) => facts.filter((row) => row.match.stageCode === code && matchPasses(row, filter)).length
      }
      onStage={(code) => void open(code)}
    />
  )
  const teamFilter = (
    <TeamFilter ws={ws} teamIds={teamIds} teamId={teamId} onTeam={(id) => ws.keep({ team: id || undefined })} />
  )
  const needFilter = (
    <NeedFilter
      filter={filter}
      counts={filterCounts(withTeam)}
      scroll={compact}
      onFilter={(next) => void leaving().then((ok) => ok && setFilter(next))}
    />
  )

  return (
    <div className="space-y-4">
      {compact ? (
        // A phone gets the stage, then one row for whose matches and the tools, then what is left: the matches start
        // within the first screen.
        <div className="space-y-2.5">
          {stageTabs}
          <div className="flex items-center justify-end gap-1 empty:hidden">
            {matches.length > 0 && <div className="min-w-0 flex-1">{teamFilter}</div>}
            <CheckMark ws={ws} part={`SCHEDULE:${stage.code}`} compact />
            {setupButton}
          </div>
          {matches.length > 0 && needFilter}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
          {stageTabs}
          {matches.length > 0 && (
            <>
              <div className="w-44">{teamFilter}</div>
              {needFilter}
            </>
          )}
          <span className="ml-auto">
            <CheckMark ws={ws} part={`SCHEDULE:${stage.code}`} compact />
          </span>
        </div>
      )}
      {ws.canEdit && bare && (
        <Panel title="Công cụ lịch" icon={Wrench}>
          <ScheduleSetup key={stage.code} ws={ws} stage={stage} />
        </Panel>
      )}
      {ws.canEdit && setup && !bare && (
        <SideSheet
          title="Công cụ lịch"
          about="Tạo lịch, nối nhánh và mở nhập kết quả của giai đoạn"
          width="wide"
          meta={stage.name}
          onClose={() => setSetup(false)}
          footer={<DraftFooter ws={ws} onClose={() => setSetup(false)} />}
        >
          <ScheduleSetup ws={ws} stage={stage} />
        </SideSheet>
      )}
      {loose && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-(--aov-info-soft) px-3.5 py-2.5">
          <span className="type-body">Các trận của {stage.name} chưa nối thành nhánh.</span>
          <LinkBracket ws={ws} stage={stage} />
        </div>
      )}
      {league ? (
        <LeagueMatches key={`league-${stage.code}`} {...props} />
      ) : (
        <BracketMatches key={`bracket-${stage.code}`} {...props} />
      )}
      {focused && (
        <MatchSheet
          key={focused.key}
          ws={ws}
          match={focused}
          mode={focus.open === "result" ? "result" : undefined}
          onClose={closeMatch}
        />
      )}
      {outside && (
        <SideSheet
          title={seriesLabel(outside.content) || "Trận ngoài lịch"}
          about="Người của một trận không có trong lịch"
          meta="Không có trong lịch của giải"
          onClose={closeMatch}
        >
          <div className="p-5">
            <MatchPeople ws={ws} record={outside} />
          </div>
        </SideSheet>
      )}
    </div>
  )
}

/** Every planned match with its series, its recorded games and what readers see of it. */
export function scheduleFacts(
  ws: Pick<Workspace, "plan" | "resolved" | "series" | "games" | "published">,
): MatchFacts[] {
  const series = new Map(ws.series.map((row) => [row.id, row]))
  const games = new Map<string, NonNullable<Workspace["games"]>>()
  for (const game of ws.games ?? []) {
    const list = games.get(game.content.seriesId)
    if (list) list.push(game)
    else games.set(game.content.seriesId, [game])
  }
  return ws.plan.matches.map((match) => ({
    match,
    row: ws.resolved.get(match.key),
    series: match.seriesId ? series.get(match.seriesId) : undefined,
    games: (match.seriesId && games.get(match.seriesId)) || [],
    gamesKnown: !!ws.games,
    published: ws.published ? (ws.published.resolved.find((row) => row.key === match.key) ?? null) : undefined,
  }))
}
