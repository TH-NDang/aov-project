import { useMemo, useState, type ReactNode } from "react"
import { useNavigate, useSearchParams } from "react-router"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { LayoutTemplate, Medal, Plus, Trash2, Upload } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { PartedHead } from "@/components/parted-head"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { useSearchPatch } from "@/hooks/use-search-param"
import { AccessGate, type Access } from "@/features/esports/pages/esports-shell"
import { CreateTournamentSheet } from "../components/create-tournament-sheet"
import { RegistryEditor } from "../components/registry-editor"
import { RegistryImportSheet } from "../components/registry-import"
import { TournamentBulkBar } from "../components/tournament-bulk-bar"
import type { TournamentRowActions } from "../components/tournament-row-menu"
import { useRecordLifecycle } from "../components/use-record-lifecycle"
import { useRowSelection } from "../components/use-row-selection"
import { useTournamentChanges } from "../components/use-tournament-changes"
import { useUrlSearch } from "../components/use-url-search"
import { coverageMeasureOf } from "../model/recording-coverage"
import { partDefaults } from "../model/tournament-parts"
import { searchTournaments } from "../model/tournament-search"
import { tournamentWorkOf, withWork, workCounts } from "../model/tournament-work"
import { ActiveEvents } from "./active-events"
import { SeasonMatrix } from "./season-matrix"
import { TournamentResults } from "./tournament-results"
import { useStatusFix } from "./use-status-fix"
import { useTournamentHub } from "./use-tournament-hub"
import { ViewSelect } from "./view-select"
import "./tournament-hub-page.css"

type Entry = DocumentView<TournamentContent>
/** The sheet open over the page. */
type Dialog = { type: "create"; source?: Entry; partOf?: Entry } | { type: "edit"; entry: Entry } | { type: "import" }

/**
 * Every tournament: first the one being recorded, then each season of each circuit with how much of it is recorded.
 * A search, or a kind of work chosen, turns the seasons into a list of what it finds.
 */
export function TournamentHubPage() {
  return <AccessGate>{(access) => <Hub access={access} />}</AccessGate>
}

function Hub({ access }: { access: Access }) {
  const { actorKey, canWrite } = access
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const patch = useSearchPatch()
  const { search, setSearch, settled } = useUrlSearch()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const hub = useTournamentHub(actorKey)
  const { entries, about, circuits, coverage, published, partsOf } = hub
  const work = tournamentWorkOf(params.get("work"))
  const measure = coverageMeasureOf(params.get("measure"))
  const scope = `${settled}|${work}`
  const found = useMemo(
    () => withWork(searchTournaments(entries, settled, { circuits, parts: partsOf }), work, { coverage, published }),
    [entries, settled, circuits, partsOf, work, coverage, published],
  )
  const counts = useMemo(
    () => (coverage && published ? workCounts(entries, { coverage, published }) : undefined),
    [entries, coverage, published],
  )
  const narrowed = !!settled.trim() || !!work

  const selection = useRowSelection(narrowed ? found.map((entry) => entry.id) : [], scope)
  const changes = useTournamentChanges({ parts: partsOf, onSettled: selection.settle })
  const lifecycle = useRecordLifecycle("tournaments", { onChanged: () => {} })
  const fixStatus = useStatusFix()
  const onStatus = canWrite ? fixStatus : undefined
  const actions: TournamentRowActions | undefined = canWrite
    ? {
        duplicate: (source) => setDialog({ type: "create", source }),
        addPart: (partOf) => setDialog({ type: "create", partOf }),
        edit: (entry) => setDialog({ type: "edit", entry }),
        changeStatus: (entry, status) => void changes.changeStatus([entry], status),
        trash: (entry) => void lifecycle.remove(entry, entry.content.name),
      }
    : undefined

  return (
    <div className="thb">
      <PartedHead title="Giải đấu">
        <SearchField
          className="thb-search"
          value={search}
          onChange={setSearch}
          label="Tìm giải đấu"
          placeholder="Tên, năm, khu vực…"
          shortcut
        />
        <PageActionsMenu label="Thể thức, cách tính hạng, nhập dữ liệu, thùng rác">
          <DropdownMenuItem onSelect={() => navigate("/tournaments/formats")}>
            <LayoutTemplate /> Thể thức
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/tournaments/tiers")}>
            <Medal /> Cách tính hạng
          </DropdownMenuItem>
          {canWrite && (
            <DropdownMenuItem onSelect={() => setDialog({ type: "import" })}>
              <Upload /> Nhập dữ liệu
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => navigate("/tournaments/trash")}>
            <Trash2 /> Thùng rác
          </DropdownMenuItem>
        </PageActionsMenu>
        {canWrite && (
          <Button type="button" variant="outline" onClick={() => setDialog({ type: "create" })}>
            <Plus aria-hidden="true" /> Tạo giải đấu
          </Button>
        )}
      </PartedHead>
      <div className="thb-pane">
        {hub.error ? (
          <ErrorState className="thb-note" error={hub.error} onRetry={hub.retry} />
        ) : hub.isPending ? (
          <LoadingState className="thb-note" />
        ) : !entries.length ? (
          <EmptyState className="thb-note">Chưa có giải đấu nào.</EmptyState>
        ) : (
          <>
            {!narrowed && (
              <ActiveEvents
                entries={entries}
                about={about}
                circuits={circuits}
                actorKey={actorKey}
                actions={actions}
                onStatus={onStatus}
                onEveryConflict={() => patch({ work: "CONFLICT" })}
              />
            )}
            <div className="thb-view">
              <ViewSelect measure={measure} work={work} counts={counts} onChange={patch} />
              {hub.countsFailed && (
                <ErrorState message="Chưa tải được phần đã ghi của các giải." onRetry={hub.retryCounts} />
              )}
            </div>
            {lifecycle.failure && <div className="thb-note">{lifecycle.failure}</div>}
            {!narrowed ? (
              <SeasonMatrix entries={entries} circuits={circuits} measure={measure} about={about} actions={actions} />
            ) : found.length ? (
              <TournamentResults
                entries={found}
                about={about}
                actions={actions}
                onStatus={onStatus}
                selection={canWrite ? selection : undefined}
                search={settled}
                scope={scope}
              />
            ) : (
              <EmptyState className="thb-note">
                {settled.trim() ? `Không có giải nào khớp “${settled.trim()}”.` : "Không còn giải nào ở nhóm này."}
              </EmptyState>
            )}
          </>
        )}
        {canWrite && (
          <TournamentBulkBar
            selected={found.filter((entry) => selection.ids.has(entry.id))}
            changes={changes}
            onClear={() => selection.select([])}
          />
        )}
      </div>
      <HubDialog dialog={dialog} actorKey={actorKey} onClose={() => setDialog(null)} />
    </div>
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
