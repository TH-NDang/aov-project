import { useEffect, useMemo, type ReactNode } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { notesByItem } from "@aov/ui/lib/machine-build"
import { SplitPage, useSplit } from "@/components/split-page"
import { useUrlSearch } from "@/features/tournaments/components/use-url-search"
import { usePublicHeroes } from "@/lib/public-heroes"
import { MachineBuildEntry } from "./machine-build-entry"
import { MachineBuildList } from "./machine-build-list"
import type { MachineRunDetail, ReviewStatus } from "./machine-builds-api"
import {
  buildRows,
  CHANGE_LABELS,
  narrowRows,
  nextWaiting,
  STATUS_LABELS,
  type ChangeFilter,
} from "./machine-builds-model"
import { RunTools } from "./run-tools"
import { useMachineRun, useMachineRuns } from "./use-machine-builds"

const LIST_LABEL = "Build của lần tạo này"

/**
 * Builds the machine made for a version of the game (ADR-103): each with the reasons for its items, changed where it
 * needs to be and let through to the Wiki one by one or together.
 */
export function MachineBuildsPage() {
  const [params, setParams] = useSearchParams()
  const runs = useMachineRuns()
  const list = runs.data?.items ?? []
  const selected = list.find((run) => run.id === params.get("run")) ?? list[0]
  const detail = useMachineRun(selected?.id)
  const select = (id: string | undefined) => setParams(id ? { run: id } : {}, { replace: true })

  if (detail.data)
    return (
      <Run
        key={detail.data.run.id}
        detail={detail.data}
        toolsOf={(rows) => <RunTools runs={list} run={detail.data.run} rows={rows} onSelect={select} />}
      />
    )
  const failed = [runs, detail].find((query) => query.isError)
  return (
    <Frame tools={<RunTools runs={list} run={selected} rows={[]} onSelect={select} />}>
      {failed ? (
        <ErrorState className="p-6" error={failed.error} onRetry={() => void failed.refetch()} />
      ) : runs.isPending || selected ? (
        <LoadingState className="p-6" />
      ) : (
        <EmptyState className="p-6">Chưa có build máy tạo. Bấm ⋯ để nhập tệp của một lần tạo.</EmptyState>
      )}
    </Frame>
  )
}

/** The page before there is a run to read. */
function Frame({ tools, children }: { tools: ReactNode; children: ReactNode }) {
  const { root, split } = useSplit()
  return (
    <SplitPage
      root={root}
      split={split}
      title="Tướng"
      within="/machine-builds"
      actions={tools}
      listLabel={LIST_LABEL}
      list={children}
      open={false}
    >
      {null}
    </SplitPage>
  )
}

const oneOf = <K extends string>(labels: Record<K, string>, value: string | null) =>
  value && value in labels ? (value as K) : undefined

function Run({
  detail: { run, items, builds },
  toolsOf,
}: {
  detail: MachineRunDetail
  toolsOf: (rows: ReturnType<typeof buildRows>) => ReactNode
}) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const from = useLocation().state as { fromList?: boolean } | null
  const heroes = usePublicHeroes().data
  const { root, split, fits } = useSplit()
  const { search, setSearch, settled: query } = useUrlSearch()
  const status = oneOf<ReviewStatus>(STATUS_LABELS, params.get("show"))
  const change = oneOf<ChangeFilter>(CHANGE_LABELS, params.get("change"))
  const openId = params.get("build")

  const all = useMemo(() => buildRows(builds, heroes), [builds, heroes])
  const notes = useMemo(() => notesByItem(items), [items])
  const rows = useMemo(() => narrowRows(all, { query, status, change }), [all, query, status, change])
  const open = all.find(({ build }) => build.id === openId)
  const at = rows.findIndex(({ build }) => build.id === openId)

  const set = (key: string, value = "") =>
    setParams(
      (now) => {
        const next = new URLSearchParams(now)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  // Beside the list there is always a build to read, one still to be looked at if there is any.
  const first = (rows.find(({ build }) => build.status === "WAITING") ?? rows[0])?.build.id
  useEffect(() => {
    if (!openId && first && fits()) set("build", first)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `set` only writes the address.
  }, [openId, first, fits])

  return (
    <SplitPage
      root={root}
      split={split}
      title="Tướng"
      within="/machine-builds"
      actions={toolsOf(rows)}
      listLabel={LIST_LABEL}
      list={
        <MachineBuildList
          run={run}
          rows={rows}
          search={search}
          onSearch={setSearch}
          status={status}
          onStatus={(next) => set("show", next)}
          change={change}
          onChange={(next) => set("change", next)}
          current={openId ?? undefined}
          beside={split}
        />
      }
      open={!!openId}
    >
      {open ? (
        <MachineBuildEntry
          key={open.build.id}
          run={run}
          notes={notes}
          row={open}
          heroes={heroes}
          around={{ before: rows[at - 1], after: at < 0 ? rows[0] : rows[at + 1] }}
          onOpen={(id) => set("build", id)}
          onDecided={() => {
            const next = nextWaiting(rows, open.build.id)
            if (next) set("build", next.build.id)
          }}
          onBack={() => (from?.fromList ? void navigate(-1) : set("build"))}
        />
      ) : (
        !!openId && <EmptyState className="m-auto">Lần tạo này không có build đó</EmptyState>
      )}
    </SplitPage>
  )
}
