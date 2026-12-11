import { useMemo, useState, type ReactNode } from "react"
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { competitionApi, competitionKeys } from "@/features/competition/competition-api"
import { useCircuitMarks, useCircuitPages } from "@/features/competition/use-circuit-marks"
import { useNavigate, useSearchParams } from "react-router"
import type { DocumentView, TournamentContent, TournamentStats as ContractStats } from "@aov/community-contracts"
import { LayoutGrid, List, Plus, Trash2, Upload } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { PageHeader } from "@/components/page-header"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { ViewSwitch, type ViewOption } from "@/components/view-switch"
import { CreateTournamentSheet } from "@/features/tournaments/components/create-tournament-sheet"
import { RegistryEditor } from "@/features/tournaments/components/registry-editor"
import { RegistryImportSheet } from "@/features/tournaments/components/registry-import"
import { useTournamentRecording, useTournamentStats } from "../data/use-esports-data"
import { TournamentList } from "@/features/tournaments/components/tournament-list"
import { MeasureTabs, TournamentOverview } from "@/features/tournaments/components/tournament-overview"
import { TournamentBulkBar } from "@/features/tournaments/components/tournament-bulk-bar"
import { TournamentShelf } from "@/features/tournaments/components/tournament-shelf"
import {
  TOURNAMENT_LAYOUTS,
  TournamentOrder,
  TournamentToolbar,
  type TournamentLayout,
} from "@/features/tournaments/components/tournament-toolbar"
import type { TournamentRowActions } from "@/features/tournaments/components/tournament-row-menu"
import { useRecordLifecycle } from "@/features/tournaments/components/use-record-lifecycle"
import { useRowSelection } from "@/features/tournaments/components/use-row-selection"
import { useTournamentChanges } from "@/features/tournaments/components/use-tournament-changes"
import { useUrlSearch } from "@/features/tournaments/components/use-url-search"
import { regionsNamedBy } from "@/features/tournaments/model/record-reason"
import { coverageMeasureOf, coverageOf } from "@/features/tournaments/model/recording-coverage"
import {
  activeTournaments,
  circuitGroups,
  contradictedTournaments,
  foldGroups,
  type CircuitRef,
} from "@/features/tournaments/model/tournament-groups"
import { partDefaults, partsByMainEvent } from "@/features/tournaments/model/tournament-parts"
import { tournamentWorkOf, withWork, workCounts } from "@/features/tournaments/model/tournament-work"
import { tournamentApi, tournamentKeys, type TournamentSort } from "@/features/tournaments/api/tournament-api"
import {
  ManagementEmpty,
  ManagementFooter,
  ManagementLoading,
  ManagementPanel,
} from "@/features/tournaments/components/management-list"
import { STATUS_LABELS } from "../model/labels"
import { AccessGate, EsportsPage, LoadError, tournamentPath, type Access } from "./esports-shell"

type TournamentStats = Omit<ContractStats, "tournamentId">
type Entry = DocumentView<TournamentContent>
/** The sheet open over the list. */
type Dialog = { type: "create"; source?: Entry; partOf?: Entry } | { type: "edit"; entry: Entry } | { type: "import" }

/** The overview and the groups need every season at once; the registry holds a few hundred, and this is the largest page. */
const WHOLE_LIST = 500
/** Circuits, or tournaments of a list without them, drawn before the reader scrolls for more. */
const CIRCUITS = 8
const ROWS = 40

type HubView = "OVERVIEW" | "LIST"
const VIEWS: readonly ViewOption<HubView>[] = [
  { value: "OVERVIEW", label: "Toàn cảnh", Icon: LayoutGrid },
  { value: "LIST", label: "Danh sách", Icon: List },
]

export function TournamentHubPage() {
  return <AccessGate>{(access) => <Hub access={access} />}</AccessGate>
}

function Hub({ access }: { access: Access }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { search, setSearch, settled } = useUrlSearch()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(new Set())
  const wanted = params.get("status") ?? ""
  const status = wanted in STATUS_LABELS ? wanted : ""
  const tier = params.get("tier") ?? ""
  const region = params.get("region") ?? ""
  const year = params.get("year") ?? ""
  const layout =
    (Object.keys(TOURNAMENT_LAYOUTS) as TournamentLayout[]).find((value) => value === params.get("sort")) ?? "CIRCUIT"
  const view: HubView = params.get("view") === "list" ? "LIST" : "OVERVIEW"
  const overview = view === "OVERVIEW"
  const grouped = !overview && layout === "CIRCUIT"
  const work = tournamentWorkOf(params.get("work"))
  const measure = coverageMeasureOf(params.get("measure"))
  // The overview lays its tournaments out itself, from the same list the groups are made of.
  const order = overview || grouped ? "RECENT" : layout
  const narrowed = {
    q: settled,
    status,
    tier,
    region,
    year,
    alsoRegions: regionsNamedBy(settled),
    // Qualifiers, wildcards and other parts come with their main event instead of as rows of their own.
    level: "MAIN" as const,
  }
  const tournaments = useInfiniteQuery({
    queryKey: tournamentKeys.hub(access.actorKey, settled, { status, tier, region, year }, order),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      tournamentApi.searchTournaments(
        { ...narrowed, sort: order as TournamentSort, page: pageParam, size: WHOLE_LIST },
        signal,
      ),
    getNextPageParam: nextPageOf,
    // Keeps the toolbar and the rows on screen while a new search is on its way.
    placeholderData: keepPreviousData,
  })
  const facets = useQuery({
    queryKey: tournamentKeys.hubFacets(access.actorKey, settled, { status, tier, region, year }),
    queryFn: ({ signal }) => tournamentApi.tournamentFacets(narrowed, signal),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
  const parts = useQuery({
    queryKey: tournamentKeys.parts(access.actorKey, "every"),
    queryFn: ({ signal }) => tournamentApi.tournamentParts(undefined, signal),
    staleTime: 30_000,
  })
  const partsByEvent = useMemo(() => partsByMainEvent(parts.data ?? []), [parts.data])
  const counters = useTournamentStats()
  const recording = useTournamentRecording()
  const plans = useQuery({
    queryKey: competitionKeys.summaries(access.actorKey),
    queryFn: competitionApi.summaries,
  })
  // The circuits' codes, which find the marks drawn for them; a season shows its circuit's mark in every layout.
  const circuitPages = useCircuitPages()
  const marks = useCircuitMarks()
  // How far the owner's own checks of each tournament go; only Admin shows them.
  const verifications = useQuery({
    queryKey: competitionKeys.verificationSummaries(access.actorKey),
    queryFn: competitionApi.verificationSummaries,
    staleTime: 30_000,
  })
  const checked = useMemo(
    () => verifications.data && new Map(verifications.data.map((row) => [row.tournamentId, row])),
    [verifications.data],
  )

  const stats = useMemo(() => {
    const result = new Map<string, TournamentStats>()
    for (const row of counters.data ?? [])
      result.set(row.tournamentId, { teams: row.teams, matches: row.matches, played: row.played })
    for (const plan of plans.data || []) {
      const previous = result.get(plan.id)
      result.set(plan.id, { teams: plan.entrants, matches: plan.matches, played: previous?.played || 0 })
    }
    return result
  }, [counters.data, plans.data])

  const published = useMemo(
    () => plans.data && new Set(plans.data.filter((plan) => plan.publishedAt).map((plan) => plan.id)),
    [plans.data],
  )

  const circuits = useMemo(() => {
    const codes = new Map((circuitPages.data?.items ?? []).map((page) => [page.id, page.code]))
    const result = new Map<string, CircuitRef>()
    for (const { id, circuit, circuitPageId } of plans.data ?? [])
      if (circuit)
        result.set(id, {
          id: circuitPageId || circuit,
          name: circuit,
          code: circuitPageId ? codes.get(circuitPageId) : undefined,
        })
    return result
  }, [plans.data, circuitPages.data])

  const loaded = useMemo(() => tournaments.data?.pages.flatMap((page) => page.items) ?? [], [tournaments.data])
  const coverage = useMemo(() => {
    if (!recording.data) return undefined
    const counts = new Map(recording.data.map((row) => [row.tournamentId, row]))
    return new Map(loaded.map((entry) => [entry.id, coverageOf(entry.content, counts.get(entry.id))]))
  }, [recording.data, loaded])
  const entries = useMemo(() => withWork(loaded, work, { coverage, published }), [loaded, work, coverage, published])
  const workLeft = useMemo(
    () => (coverage && published ? workCounts(loaded, { coverage, published }) : undefined),
    [loaded, coverage, published],
  )
  const matching = work ? entries.length : (tournaments.data?.pages[0]?.totalElements ?? 0)
  const filtered = !!search.trim() || !!status || !!tier || !!region || !!year || !!work
  const scope = [settled, status, tier, region, year, work, view, layout].join("|")
  const groups = useMemo(
    () => (grouped ? foldGroups(circuitGroups(entries, circuits), (key) => filtered || openGroups.has(key)) : []),
    [grouped, entries, circuits, filtered, openGroups],
  )
  const revealedGroups = useRevealedRows(groups, scope, CIRCUITS)
  const revealedRows = useRevealedRows(entries, scope, ROWS)
  const revealed = grouped ? revealedGroups : revealedRows
  // Rows can be ticked only where they show their boxes.
  const visible = overview ? [] : grouped ? revealedGroups.rows.flatMap((group) => group.entries) : revealedRows.rows
  const toggleGroup = (key: string) =>
    setOpenGroups((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })
  const resetFilters = () => {
    setSearch("")
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const key of ["q", "status", "tier", "region", "year", "work"]) next.delete(key)
      return next
    })
  }
  const setFilter = (key: string, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })

  const selection = useRowSelection(
    visible.map((entry) => entry.id),
    scope,
  )
  const selected = visible.filter((entry) => selection.ids.has(entry.id))
  const changes = useTournamentChanges({ parts: partsByEvent, onSettled: selection.settle })
  const lifecycle = useRecordLifecycle("tournaments", { onChanged: () => {} })
  const actions: TournamentRowActions | undefined = access.canWrite
    ? {
        duplicate: (source) => setDialog({ type: "create", source }),
        addPart: (partOf) => setDialog({ type: "create", partOf }),
        edit: (entry) => setDialog({ type: "edit", entry }),
        changeStatus: (entry, next) => void changes.changeStatus([entry], next),
        trash: (entry) => void lifecycle.remove(entry, entry.content.name),
      }
    : undefined
  const error = (tournaments.isLoadingError ? tournaments.error : null) ?? counters.error

  return (
    <EsportsPage>
      <PageHeader
        title="Giải đấu"
        actions={
          <>
            {access.canWrite && (
              <Button onClick={() => setDialog({ type: "create" })}>
                <Plus aria-hidden="true" /> Tạo giải đấu
              </Button>
            )}
            <PageActionsMenu label="Giải đấu: nhập dữ liệu và thùng rác">
              {access.canWrite && (
                <DropdownMenuItem onSelect={() => setDialog({ type: "import" })}>
                  <Upload />
                  Nhập dữ liệu
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => navigate("/tournaments/trash")}>
                <Trash2 />
                Thùng rác
              </DropdownMenuItem>
            </PageActionsMenu>
          </>
        }
      />

      {overview && !filtered && (
        <TournamentShelf
          entries={[...activeTournaments(loaded), ...contradictedTournaments(loaded)]}
          stats={counters.isSuccess && !plans.isPending ? stats : undefined}
          href={tournamentPath}
          marks={marks}
          onFix={actions?.changeStatus}
        />
      )}

      {error ? (
        <LoadError error={error} onRetry={() => void Promise.all([tournaments.refetch(), counters.refetch()])} />
      ) : tournaments.isPending ||
        ((overview || grouped) && plans.isPending) ||
        // What the list is narrowed to is not known before the counts are there.
        (work && !workLeft && !recording.isError && !plans.isError) ? (
        <ManagementLoading />
      ) : (
        <ManagementPanel>
          <TournamentToolbar
            search={search}
            onSearchChange={setSearch}
            values={{ status, tier, region, year, work }}
            facets={facets.data}
            work={workLeft}
            onFilter={setFilter}
            onReset={filtered ? resetFilters : undefined}
          />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b px-3 py-2 @3xl:gap-x-4 @3xl:px-4">
            <ViewSwitch
              label="Cách xem giải đấu"
              value={view}
              options={VIEWS}
              onChange={(next) => setFilter("view", next === "LIST" ? "list" : "")}
            />
            {overview ? (
              <>
                <MeasureTabs value={measure} onChange={(next) => setFilter("measure", next === "ALL" ? "" : next)} />
                <span className="type-meta ml-auto inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="size-3.5 rounded-sm border border-(--aov-success)/60" />
                  Công khai
                </span>
              </>
            ) : (
              <TournamentOrder value={layout} onChange={(next) => setFilter("sort", next === "CIRCUIT" ? "" : next)} />
            )}
            {recording.isError && (
              <span role="alert" className="type-meta text-destructive">
                Chưa tải được phần đã ghi của các giải.{" "}
                <button type="button" className="underline" onClick={() => void recording.refetch()}>
                  Tải lại
                </button>
              </span>
            )}
          </div>
          {lifecycle.failure && <div className="border-b p-3">{lifecycle.failure}</div>}
          {overview && entries.length ? (
            <TournamentOverview
              entries={entries}
              circuits={circuits}
              coverage={coverage}
              measure={measure}
              published={published}
              href={tournamentPath}
            />
          ) : visible.length ? (
            <TournamentList
              entries={visible}
              groups={grouped ? revealedGroups.rows : undefined}
              onToggleGroup={filtered ? undefined : toggleGroup}
              stats={counters.isSuccess && !plans.isPending ? stats : undefined}
              coverage={coverage}
              parts={partsByEvent}
              published={published}
              checked={checked}
              actions={actions}
              selection={access.canWrite ? selection : undefined}
              search={settled}
              href={tournamentPath}
              marks={marks}
            />
          ) : (
            <ManagementEmpty
              title={filtered ? "Không tìm thấy giải đấu" : "Chưa có giải đấu"}
              description={
                filtered
                  ? "Thử tên khác hoặc xóa bộ lọc để xem toàn bộ giải đấu."
                  : "Tạo giải đấu để bắt đầu quản lý lịch thi đấu và kết quả."
              }
              onReset={filtered ? resetFilters : undefined}
            />
          )}
          <ManagementFooter
            count={matching}
            total={facets.data?.total ?? matching}
            noun="giải đấu"
            rows={overview || grouped ? entries : visible}
            loader={!overview && revealed.loader.hasNextPage ? revealed.loader : tournaments}
          />
        </ManagementPanel>
      )}

      {access.canWrite && (
        <TournamentBulkBar selected={selected} changes={changes} onClear={() => selection.select([])} />
      )}
      <HubDialog dialog={dialog} actorKey={access.actorKey} onClose={() => setDialog(null)} />
    </EsportsPage>
  )
}

function HubDialog({
  dialog,
  actorKey,
  onClose,
}: {
  dialog: Dialog | null
  actorKey: string
  onClose: () => void
}): ReactNode {
  if (dialog?.type === "create")
    return (
      <CreateTournamentSheet
        source={dialog.source}
        defaults={dialog.partOf && partDefaults(dialog.partOf.id, dialog.partOf.content)}
        onClose={onClose}
      />
    )
  if (dialog?.type === "edit") return <RegistryEditor kind="tournaments" entry={dialog.entry} open onClose={onClose} />
  if (dialog?.type === "import") return <RegistryImportSheet key={actorKey} onClose={onClose} />
  return null
}
