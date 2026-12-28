import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react"
import { useLocation, useParams, useSearchParams } from "react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { CompetitionView, TeamContent } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { confirmAction, confirmDiscard } from "@/components/confirm-dialog"
import { leavingPage, useLeaveGuard } from "@/hooks/use-leave-guard"
import { pageApi, pageKeys } from "@/features/community/api/page-api"
import { useRosters, useTournamentGames, useTournamentSeries } from "@/features/esports/data/use-esports-data"
import { AccessGate, EsportsPage, LoadError, tournamentPath, type Access } from "@/features/esports/pages/esports-shell"
import { boardTotals, recordingBoard } from "@/features/esports/model/recording-board"
import { recordingYear } from "@/features/esports/model/recording-eras"
import { RegistryEditor } from "@/features/tournaments/components/registry-editor"
import { tournamentApi, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { partDefaults, type EventFamily } from "@/features/tournaments/model/tournament-parts"
import { isAhead } from "@/features/tournaments/model/tournament-status"
import { competitionApi, competitionKeys } from "./competition-api"
import { EventPartLinks } from "./workspace/event-parts"
import { finalCheckState, finalOutcome, finalStateText } from "./workspace/final-state"
import { FinalStep } from "./workspace/final-step"
import {
  STEP_TABS,
  WORKSPACE_TABS,
  hasScore,
  landingStep,
  pendingChanges,
  resolvedIndex,
  stepFromParam,
  workspaceChecks,
  type WorkspaceStep,
  type WorkspaceTab,
} from "./workspace/model"
import { CopySetupSheet } from "./workspace/copy-setup-sheet"
import { PlanHistorySheet } from "./workspace/plan-history-sheet"
import {
  FOCUS_KEYS,
  teamViewOf,
  type Workspace as WorkspaceApi,
  type WorkspaceAction,
  type WorkspaceFocus,
} from "./workspace/parts"
import { berthsIssue } from "./workspace/qualification-model"
import { PublishSheet } from "./workspace/publish-sheet"
import { RecordStep } from "./workspace/record-step"
import { ScheduleStep } from "./workspace/schedule-step"
import { SetupStep } from "./workspace/setup-step"
import { StageRail } from "./workspace/stage-rail"
import { TeamsStep } from "./workspace/teams-step"
import { useContentChecks } from "./workspace/use-content-checks"
import { useDataIssues } from "./workspace/use-data-issues"
import { usePlanDraft } from "./workspace/use-plan-draft"
import { useRosterPlayers } from "./workspace/use-roster-players"
import { ENTRY_STATUS_LABELS } from "./peek/peek-model"
import { backFromState } from "./peek/peek-model"
import { PeekWorldProvider, type PeekWorld } from "./peek/peek-world"
import { useWaitingWork } from "./workspace/use-waiting-work"
import { useWorkspaceKeys } from "./workspace/use-workspace-keys"
import { PrepareStrip } from "./workspace/prepare-strip"
import { WaitingStrip } from "./workspace/waiting-strip"
import { WorkspaceHeader, WorkspaceToolbar } from "./workspace/workspace-header"
import { WorkspaceTabs, type TabState } from "./workspace/workspace-tabs"
import { draftChanges } from "./model/plan-draft"
import type { CopyPart } from "./model/copy-setup"

/** The parameter that opens the check and publication over a tab. */
const CHECK_PARAM = "check"

export function CompetitionWorkspace() {
  return <AccessGate>{(access) => <Loader access={access} />}</AccessGate>
}

function Loader({ access }: { access: Access }) {
  const { tournamentId = "" } = useParams()
  const query = useQuery({
    queryKey: competitionKeys.plan(access.actorKey, tournamentId),
    queryFn: () => competitionApi.read(tournamentId),
  })
  if (query.isError)
    return (
      <EsportsPage>
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      </EsportsPage>
    )
  if (!query.data)
    return (
      <EsportsPage>
        <p>Đang tải không gian giải đấu…</p>
      </EsportsPage>
    )
  return <Workspace entry={query.data} access={access} />
}

function Workspace({ entry, access }: { entry: CompetitionView; access: Access }) {
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const landing = landingStep(entry.content.plan)
  const asked = stepFromParam(params.get("step"), landing)
  // Publishing is a sheet over the tab that is open; a link to it alone opens it over the first one.
  const step = asked === "publish" ? landing : asked
  const checking = asked === "publish" || params.has(CHECK_PARAM)
  // A tournament opened from a profile keeps the way back to it while its steps change.
  const cameFrom = backFromState(location.state)
  const backTo = cameFrom?.to
  const backLabel = cameFrom?.label
  const go = useCallback(
    (value: WorkspaceStep, focus: WorkspaceFocus = {}) =>
      setParams(
        (current) => {
          if (value === "publish") {
            const next = new URLSearchParams(current)
            next.set(CHECK_PARAM, "1")
            return next
          }
          return {
            step: value,
            ...Object.fromEntries(FOCUS_KEYS.flatMap((key) => (focus[key] ? [[key, focus[key]]] : []))),
          } as Record<string, string>
        },
        {
          preventScrollReset: value === "publish",
          state: backTo && backLabel ? { back: { label: backLabel, to: backTo } } : undefined,
        },
      ),
    [setParams, backTo, backLabel],
  )
  const closeCheck = useCallback(
    () =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          next.delete(CHECK_PARAM)
          if (next.get("step") && stepFromParam(next.get("step"), "overview") === "publish") next.delete("step")
          return next
        },
        {
          replace: true,
          preventScrollReset: true,
          state: backTo && backLabel ? { back: { label: backLabel, to: backTo } } : undefined,
        },
      ),
    [setParams, backTo, backLabel],
  )
  const keep = useCallback(
    (patch: WorkspaceFocus) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(patch)) {
            if (value) next.set(key, value)
            else next.delete(key)
          }
          return next
        },
        {
          replace: true,
          preventScrollReset: true,
          state: backTo && backLabel ? { back: { label: backLabel, to: backTo } } : undefined,
        },
      ),
    [setParams, backTo, backLabel],
  )
  const focus = useMemo(
    () => Object.fromEntries(FOCUS_KEYS.map((key) => [key, params.get(key) ?? undefined])) as WorkspaceFocus,
    [params],
  )

  const draft = usePlanDraft(entry.content.plan)
  const { plan, change, changeAll, reset } = draft
  const [baseline, setBaseline] = useState(entry.content.plan)
  const [draftVersion, setDraftVersion] = useState(entry.version)
  const dirty = JSON.stringify(plan) !== JSON.stringify(baseline)
  const [notice, setNotice] = useState("")
  const [editing, setEditing] = useState(false)
  const [addingPart, setAddingPart] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [copying, setCopying] = useState<{ parts?: CopyPart[]; from?: string } | null>(null)
  const [pickedTeams, setPickedTeams] = useState<Record<string, TeamContent>>({})

  const series = useTournamentSeries(entry.id)
  const rosters = useRosters(entry.id)
  const games = useTournamentGames(entry.id)
  const tournament = useQuery({
    queryKey: tournamentKeys.one("tournaments", access.actorKey, entry.id),
    queryFn: ({ signal }) => tournamentApi.read("tournaments", entry.id, signal),
  })
  // A tournament is either a main event or a part of one; both show the same row of tabs.
  const mainEventId = entry.content.tournament.parentTournamentId || entry.id
  const isPart = mainEventId !== entry.id
  const mainEvent = useQuery({
    queryKey: tournamentKeys.one("tournaments", access.actorKey, mainEventId),
    queryFn: ({ signal }) => tournamentApi.read("tournaments", mainEventId, signal),
    enabled: isPart,
  })
  const parts = useQuery({
    queryKey: tournamentKeys.parts(access.actorKey, mainEventId),
    queryFn: ({ signal }) => tournamentApi.tournamentParts(mainEventId, signal),
    staleTime: 30_000,
  })
  const family: EventFamily = useMemo(
    () => ({
      mainEventId,
      mainName: isPart ? mainEvent.data?.content.name : entry.content.tournament.name,
      isPart,
      parts: parts.data ?? [],
    }),
    [mainEventId, isPart, mainEvent.data, entry.content.tournament.name, parts.data],
  )
  const organization = useQuery({
    queryKey: pageKeys.page(access.actorKey, plan.organizerPageId),
    queryFn: () => pageApi.read(plan.organizerPageId!),
    enabled: !!plan.organizerPageId,
  })
  // What readers see now; compared with the draft to list what a new publication would change.
  const published = useQuery({
    queryKey: competitionKeys.published(entry.id, entry.publishedAt),
    queryFn: () => competitionApi.readPublished(entry.id),
    enabled: !!entry.publishedAt,
  })

  useLeaveGuard(leavingPage(dirty), () =>
    confirmDiscard({
      title: "Rời trang?",
      description: "Bạn đang có thay đổi chưa lưu.",
      confirmLabel: "Rời trang, bỏ thay đổi",
    }),
  )
  // Read only when the server copy changes: a save that ends the edits must not take the plan and its version back to
  // the copy loaded before it.
  const hasEdits = useEffectEvent(() => dirty)
  useEffect(() => {
    if (!hasEdits()) {
      reset(entry.content.plan)
      setBaseline(entry.content.plan)
    }
    // A match result saved from the schedule bumps the plan's version on the server even while the plan has edits.
    setDraftVersion(entry.version)
  }, [entry.content.plan, entry.version, reset])
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const mutate = useMutation({
    mutationFn: async (action: WorkspaceAction) => {
      // A berth half filled in would be refused by the service with a less helpful message.
      const berthProblem = berthsIssue(plan.berths)
      if (berthProblem) throw new Error(berthProblem)
      let current = { ...entry, version: draftVersion }
      if (dirty || action === "save") current = await competitionApi.save(current, plan)
      return action === "save" ? current : competitionApi.action(current, action)
    },
    onSuccess: async (value, action) => {
      reset(value.content.plan)
      setBaseline(value.content.plan)
      setDraftVersion(value.version)
      setNotice(
        action === "publish"
          ? "Đã xuất bản giải."
          : action === "withdraw"
            ? "Đã ngừng xuất bản giải."
            : action === "materialize"
              ? "Đã tạo trận cho các cặp đủ hai đội."
              : "Đã lưu bản nháp.",
      )
      client.setQueryData(competitionKeys.plan(access.actorKey, entry.id), value)
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
    },
    meta: { silent: true },
  })
  const teams = useMemo(() => ({ ...pickedTeams, ...entry.content.teams }), [pickedTeams, entry.content.teams])
  const teamName = useCallback((id: string) => teams[id]?.name || "Đội chưa có tên", [teams])
  // What the person checked by hand, against what is saved: a draft is not what a check names.
  const verification = useContentChecks({
    tournamentId: entry.id,
    access,
    tournament: tournament.data?.content,
    plan: baseline,
    rosters: rosters.data,
    series: series.data,
    dirty,
    teamName,
  })
  const resolved = useMemo(() => resolvedIndex(entry.content.resolved), [entry.content.resolved])
  const final = useMemo(
    () =>
      finalOutcome({
        tournament: tournament.data?.content ?? entry.content.tournament,
        plan,
        resolved: entry.content.resolved,
        standings: entry.content.standings,
        teams,
      }),
    [tournament.data, entry.content, plan, teams],
  )
  const checks = useMemo(
    () =>
      workspaceChecks({
        plan,
        resolved: entry.content.resolved,
        rosters: (rosters.data ?? []).map((row) => row.content),
        organizerName: organization.data?.content?.name,
        organizerPublished: !!organization.data?.published,
        status: (tournament.data?.content ?? entry.content.tournament).status,
        over: final.over,
        final: { detail: finalStateText(final.state), state: finalCheckState(final) },
        now: Date.now(),
      }),
    [plan, entry.content, tournament.data, rosters.data, organization.data, final],
  )
  const pending = useMemo(
    () => (published.data ? pendingChanges(entry.content, published.data.content) : []),
    [entry.content, published.data],
  )
  const recorded = useMemo(
    () =>
      games.data && series.data
        ? boardTotals(
            recordingBoard({
              series: series.data,
              games: games.data,
              year: recordingYear(entry.content.tournament),
              now: Date.now(),
            }),
          )
        : undefined,
    [games.data, series.data, entry.content.tournament],
  )
  const check = (id: string) => checks.find((row) => row.id === id)
  const scored = plan.matches.filter((match) => hasScore(resolved.get(match.key))).length

  const ws: WorkspaceApi = {
    entry,
    access,
    plan,
    baseline,
    published: published.data?.content ?? null,
    change,
    changeAll,
    dirty,
    busy: mutate.isPending,
    canEdit: access.canWrite && !mutate.isPending,
    resolved,
    teams,
    team: (id) => teamViewOf(id ?? "", id ? teams[id] : undefined),
    rememberTeam: (id, name, content) => setPickedTeams((value) => ({ ...value, [id]: content ?? { code: "", name } })),
    series: series.data ?? [],
    rosters: rosters.data ?? [],
    loaded: series.isSuccess && rosters.isSuccess,
    games: games.data,
    go,
    focus,
    keep,
    openCopy: (parts, from) => setCopying({ parts, from }),
    run: (action) => mutate.mutate(action),
    openMatches: async () => {
      const opened = await mutate.mutateAsync("materialize")
      // A step of something else, which says itself how it went.
      setNotice("")
      return opened
    },
    verification,
  }
  const found = useDataIssues(ws, tournament.data)
  const work = useWaitingWork(ws, found, checks, tournament.data)
  const rosterPlayers = useRosterPlayers(entry.id, access.actorKey, !!rosters.data?.length)
  const world: PeekWorld = {
    actorKey: access.actorKey,
    tournamentId: entry.id,
    tournamentName: entry.content.tournament.name,
    team: ws.team,
    entry: (teamId) => {
      const row = plan.entrants.find((entrant) => entrant.teamId === teamId)
      return row && (ENTRY_STATUS_LABELS[row.status] ?? ENTRY_STATUS_LABELS.REGISTERED)
    },
    rosters: ws.rosters.map((row) => row.content),
    players: rosterPlayers.data,
    known: entry.content.players,
    resolved: entry.content.resolved,
    standings: entry.content.standings,
    stageName: (code) => plan.stages.find((stage) => stage.code === code)?.name,
    finalPlace: (teamId) => {
      const row = final.rows.find((line) => line.teamId === teamId)
      return row?.recorded?.place ?? row?.suggested?.place
    },
    back: { label: entry.content.tournament.name, to: location.pathname + location.search },
    openRoster: (teamId) => go("teams", { team: teamId, open: "roster" }),
    openRecord: (teamId) => go("teams", { team: teamId, open: "record" }),
    showMatches: (teamId) => go("schedule", { team: teamId }),
  }
  const changes = useMemo(
    () => (dirty ? draftChanges(baseline, plan, (id) => teams[id]?.name ?? "đội mới") : []),
    [dirty, baseline, plan, teams],
  )

  const publish = async () => {
    if (entry.publishedAt) {
      const lines = [
        ...(dirty ? ["Bản nháp đang sửa sẽ được lưu trước."] : []),
        ...pending.slice(0, 6).map((row) => row.text),
        ...(pending.length > 6 ? [`và ${pending.length - 6} thay đổi khác`] : []),
      ]
      const confirmed = await confirmAction({
        title: "Xuất bản lại giải?",
        description: lines.length
          ? `Trang công khai sẽ đổi: ${lines.join("; ")}.`
          : "Trang công khai sẽ được chụp lại từ bản nháp hiện tại.",
        confirmLabel: "Xuất bản lại",
      })
      if (!confirmed) return
    }
    mutate.mutate("publish")
  }
  const withdraw = async () => {
    const confirmed = await confirmAction({
      title: "Ngừng xuất bản giải?",
      description: "Người xem sẽ không còn thấy giải này cho tới khi bạn xuất bản lại. Bản nháp được giữ nguyên.",
      confirmLabel: "Ngừng xuất bản",
    })
    if (confirmed) mutate.mutate("withdraw")
  }
  const discard = async () => {
    const confirmed = await confirmDiscard({
      title: "Bỏ các thay đổi chưa lưu?",
      description: "Bản nháp trở về lần lưu gần nhất. Tỷ số đã lưu không bị ảnh hưởng.",
    })
    if (confirmed) reset(baseline)
  }

  const rostered = new Set(rosters.data?.map((row) => row.content.teamId))
  const noRoster = rosters.isSuccess ? plan.entrants.filter((row) => !rostered.has(row.teamId)).length : 0
  const states: Record<WorkspaceTab, TabState> = {
    schedule: plan.matches.length
      ? {
          count: `${scored}/${plan.matches.length}`,
          words: `${scored}/${plan.matches.length} trận có tỷ số`,
          todo: check("results")?.state === "todo",
        }
      : {},
    record: recorded?.games
      ? {
          count: `${recorded.complete}/${recorded.games + recorded.absent}`,
          words: `${recorded.complete}/${recorded.games + recorded.absent} ván đủ mục cần ghi`,
          todo: !!recorded.filters.MISSING,
        }
      : {},
    teams: noRoster
      ? {
          count: `${plan.entrants.length - noRoster}/${plan.entrants.length}`,
          words: `${plan.entrants.length - noRoster}/${plan.entrants.length} đội có đội hình`,
          todo: check("rosters")?.state === "todo",
        }
      : { count: `${plan.entrants.length}`, words: `${plan.entrants.length} đội` },
    overview: {},
  }
  const info = entry.content.tournament
  const compact = usePageLayout() === "compact"
  useWorkspaceKeys({
    save: () => access.canWrite && dirty && !mutate.isPending && mutate.mutate("save"),
    undo: draft.undo,
    redo: draft.redo,
    tab: (index) => WORKSPACE_TABS[index] && go(WORKSPACE_TABS[index]),
  })

  const toolbar = (
    <WorkspaceToolbar
      ws={ws}
      notice={notice}
      changes={changes}
      pending={pending.length}
      canUndo={draft.canUndo}
      canRedo={draft.canRedo}
      actions={{
        save: () => mutate.mutate("save"),
        discard: () => void discard(),
        check: () => go("publish"),
        undo: draft.undo,
        redo: draft.redo,
        openHistory: () => setHistoryOpen(true),
        openCopy: () => setCopying({}),
      }}
    />
  )
  // On a phone the actions stay on screen with the tabs only while a draft waits to be saved.
  const inHeader = compact && !dirty

  return (
    <EsportsPage>
      <WorkspaceHeader
        entry={entry}
        actions={inHeader && toolbar}
        parts={<EventPartLinks family={family} currentId={entry.id} />}
        back={
          cameFrom ??
          (isPart
            ? { label: family.mainName ?? "giải chính", to: tournamentPath(mainEventId) }
            : { label: "danh sách giải", to: "/tournaments" })
        }
      />
      <WorkspaceTabs tab={STEP_TABS[step]} states={states} onTab={(id) => go(id)}>
        {!inHeader && toolbar}
      </WorkspaceTabs>
      {access.canWrite && isAhead(entry.content.tournament.status) && (
        <PrepareStrip ws={ws} onDates={() => setEditing(true)} />
      )}
      {access.canWrite && <WaitingStrip ws={ws} work={work} />}
      {mutate.error && <LoadError error={mutate.error} onRetry={() => mutate.reset()} />}
      <PeekWorldProvider value={world}>
        <div className="min-w-0">
          {(step === "overview" || step === "format") && (
            <SetupStep
              ws={ws}
              record={tournament.data}
              family={family}
              onEditTournament={() => setEditing(true)}
              onAddPart={() => setAddingPart(true)}
            />
          )}
          {step === "teams" && <TeamsStep key={`${focus.team}-${focus.open}`} ws={ws} tournament={tournament.data} />}
          {step === "schedule" && <ScheduleStep ws={ws} final={finalCheckState(final)} />}
          {step === "final" && (
            <div className="space-y-4">
              <StageRail ws={ws} final={finalCheckState(final)} current="final" />
              <FinalStep ws={ws} tournament={tournament.data} outcome={final} />
            </div>
          )}
          {step === "record" && <RecordStep ws={ws} />}
          {checking && (
            <PublishSheet
              ws={ws}
              work={work}
              pending={pending}
              upToDate={!!entry.publishedAt && published.isSuccess && !pending.length && !dirty}
              onPublish={() => void publish()}
              onWithdraw={() => void withdraw()}
              onClose={closeCheck}
            />
          )}
        </div>
      </PeekWorldProvider>
      {editing && tournament.data && (
        <RegistryEditor open kind="tournaments" entry={tournament.data} onClose={() => setEditing(false)} />
      )}
      {historyOpen && <PlanHistorySheet ws={ws} onRestore={changeAll} onClose={() => setHistoryOpen(false)} />}
      {copying && (
        <CopySetupSheet
          ws={ws}
          record={tournament.data}
          initialParts={copying.parts}
          initialSource={copying.from}
          onPlan={changeAll}
          onClose={() => setCopying(null)}
        />
      )}
      {addingPart && (
        <RegistryEditor
          open
          kind="tournaments"
          defaults={partDefaults(entry.id, info)}
          onClose={() => setAddingPart(false)}
        />
      )}
    </EsportsPage>
  )
}
