import { useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { useSession } from "@/app/auth/auth-gate"
import { confirmDiscard } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { PartedHead } from "@/components/parted-head"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { UnsavedFoot } from "@/components/unsaved-foot"
import { useChangeEffect } from "@/hooks/use-change-effect"
import { useSaveKeys } from "@/hooks/use-save-keys"
import { useSearchPatch } from "@/hooks/use-search-param"
import { useWideBox } from "@/hooks/use-wide-box"
import { captureDay } from "@/lib/capture-day"
import { headsByCode, usePublicHeroes } from "@/lib/public-heroes"
import { stepOnEnter } from "@/lib/step-on-enter"
import { HeroNumbers } from "./hero-numbers"
import { NumberNote, numberNote, type NumberAt } from "./number-note"
import { OpenNumbers } from "./open-numbers"
import type { RankingDetail, RankingMetric, RankingSummary } from "./ranking-api"
import { RankingFilters } from "./ranking-filters"
import { RankingList } from "./ranking-list"
import {
  METRICS,
  compareWith,
  droppedHeroes,
  openNumbers,
  rankingRows,
  sameBoard,
  viewRows,
  type SortKey,
} from "./ranking-model"
import { RankingTable } from "./ranking-table"
import { SnapshotTools } from "./snapshot-tools"
import { useRankingDetail, useRankingSnapshots } from "./use-ranking"
import { useTypedValues } from "./use-typed-values"
import "./ranking-page.css"

const HOME_REGION = "VN"
/** Under this width a line has no room for every number of a hero. */
const TABLE = 760

/** The game's board of heroes in ranked, as read on a given day (ADR-025, ADR-068): one table of every number. */
export function RankingPage() {
  const [params] = useSearchParams()
  const patch = useSearchPatch()
  const snapshots = useRankingSnapshots()
  const list = snapshots.data?.items ?? []
  const asked = params.get("snapshot")
  const selected =
    list.find((snapshot) => snapshot.id === asked) ??
    list.find((snapshot) => snapshot.regionCode === HOME_REGION) ??
    list[0]
  const detail = useRankingDetail(selected?.id)
  const select = (id: string | null) => patch({ snapshot: id ?? "", compare: "", show: "" })

  if (selected && detail.data)
    return <Snapshot key={selected.id} detail={detail.data} selected={selected} list={list} onSelect={select} />
  return (
    <div className="rkp">
      <PartedHead title="Tướng" within="/ranking">
        <SnapshotTools snapshots={list} detail={null} unsaved={false} onSelect={select} />
      </PartedHead>
      {snapshots.isError || detail.isError ? (
        <ErrorState
          className="rkp-note"
          error={snapshots.error ?? detail.error}
          onRetry={() => void (snapshots.isError ? snapshots : detail).refetch()}
        />
      ) : snapshots.isPending || selected ? (
        <LoadingState className="rkp-note" />
      ) : (
        <EmptyState className="rkp-note">Chưa có số liệu nào. Bấm ⋯ để nhập một bộ ảnh đã đọc.</EmptyState>
      )}
    </div>
  )
}

function Snapshot({
  detail,
  selected,
  list,
  onSelect,
}: {
  detail: RankingDetail
  selected: RankingSummary
  list: readonly RankingSummary[]
  onSelect: (id: string | null) => void
}) {
  const [params] = useSearchParams()
  const patch = useSearchPatch()
  const canWrite = useSession().actor?.capabilities.includes("hero:write") ?? false
  const heads = usePublicHeroes(headsByCode)
  const edits = useTypedValues(detail)
  const root = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const wide = useWideBox(root, TABLE)
  const [at, setAt] = useState<NumberAt | null>(null)
  const [opened, setOpened] = useState<string | null>(null)

  const others = sameBoard(list, selected)
  const compared = compareWith(others, selected, params.get("compare"))
  const byChange = wide && !!compared && params.get("view") === "change"
  // A narrow list has room for the change beside the one number it shows.
  const compare = useRankingDetail(byChange || !wide ? compared?.id : null)
  const waits = useMemo(() => openNumbers(detail).count > 0, [detail])
  const openOnly = waits && params.get("show") === "open"
  const role = params.get("role") ?? ""
  const query = params.get("q") ?? ""
  const key = params.get("sort") ?? ""
  const sort: SortKey = key in METRICS ? (key as RankingMetric) : "TIER"
  const ascending = params.get("order") === "asc"

  const rows = useMemo(() => rankingRows(detail, compare.data), [detail, compare.data])
  const shown = useMemo(
    () => viewRows(rows, { role, openOnly, query, sort, ascending, byChange }),
    [rows, role, openOnly, query, sort, ascending, byChange],
  )
  const scope = [role, openOnly, query, sort, ascending, byChange].join("|")
  const { rows: revealed, loader } = useRevealedRows(shown, scope, 40)
  useSaveKeys(edits, pane, "[data-open]")
  // Asked for the open numbers, an editor starts typing in the first of them.
  useChangeEffect(() => {
    if (openOnly) pane.current?.querySelector<HTMLElement>("[data-open]")?.focus()
  }, [openOnly])

  const select = async (id: string | null) => {
    if (id === selected.id) return
    const leave =
      !edits.count ||
      (await confirmDiscard({
        title: `Còn ${edits.count} số chưa lưu`,
        description: "Lưu trước khi mở số liệu khác, hoặc bỏ phần đã gõ.",
        confirmLabel: "Bỏ và mở",
      }))
    if (leave) onSelect(id)
  }
  const boards = list.filter((entry) => entry.regionCode === selected.regionCode)
  const regions = [...new Set([HOME_REGION, ...list.map((entry) => entry.regionCode)])].filter((code) =>
    list.some((entry) => entry.regionCode === code),
  )
  const note = wide && !byChange ? numberNote(detail, at, edits.typed) : null
  const dropped = byChange && compare.data ? droppedHeroes(detail, compare.data) : []

  return (
    <div ref={root} className="rkp">
      <PartedHead title="Tướng" within="/ranking">
        <NativeSelect
          aria-label="Ngày cập nhật"
          className="rkp-day"
          value={selected.id}
          onChange={(event) => void select(event.target.value)}
        >
          {boards.map((entry) => (
            <option key={entry.id} value={entry.id}>
              Cập nhật {captureDay(entry.capturedAt, entry.sourceTimeZone)}
            </option>
          ))}
        </NativeSelect>
        <SearchField
          shortcut
          className="rkp-search"
          label="Tìm tướng"
          placeholder="Tìm…"
          value={query}
          onChange={(q) => patch({ q })}
        />
        <SnapshotTools
          snapshots={list}
          detail={detail}
          unsaved={edits.count > 0}
          onOpenNumbers={() => patch({ show: "open", view: "" })}
          onSelect={(id) => void select(id)}
        />
      </PartedHead>
      <RankingFilters
        regions={regions}
        region={selected.regionCode}
        onRegion={(code) => void select(list.find((entry) => entry.regionCode === code)?.id ?? null)}
        role={role}
        onRole={(value) => patch({ role: value })}
        sort={sort}
        onSort={(value) => patch({ sort: value === "TIER" ? "" : value, order: "" })}
        byChange={byChange}
        onByChange={(on) => patch({ view: on ? "change" : "", show: "" })}
        others={others}
        compared={compared}
        onCompare={(id) => patch({ compare: id })}
      />
      {waits && (!detail.confirmedAt || openOnly) && (
        <OpenNumbers
          detail={detail}
          only={openOnly}
          onOnly={(only) => patch(only ? { show: "open", view: "", role: "", q: "" } : { show: "" })}
        />
      )}
      <div
        ref={pane}
        className="rkp-pane"
        onFocus={(event) => {
          const { cell, hero } = (event.target as HTMLElement).dataset
          if (cell && hero) setAt({ heroId: hero, metric: cell as RankingMetric })
        }}
        onKeyDown={(event) => stepOnEnter(event, `[data-cell="${(event.target as HTMLElement).dataset.cell}"]`)}
      >
        {wide ? (
          <RankingTable
            rows={revealed}
            view={{ sort, ascending, byChange }}
            heads={heads.data}
            typed={edits.typed}
            canWrite={canWrite}
            onSort={(next) =>
              patch({ sort: next === "TIER" ? "" : next, order: next === sort && !ascending ? "asc" : "" })
            }
            onType={edits.type}
          />
        ) : (
          <RankingList rows={revealed} sort={sort} heads={heads.data} onOpen={setOpened} />
        )}
        {!shown.length && <EmptyState className="rkp-note">Không có tướng nào khớp.</EmptyState>}
        <InfiniteScroll query={loader} label="Đang hiện thêm tướng" />
        {dropped.length > 0 && !loader.hasNextPage && (
          <p className="rkp-note type-meta">
            Không còn trên bảng: {dropped.map((hero) => hero.nameOnScreen).join(", ")}
          </p>
        )}
      </div>
      {(!byChange || edits.count > 0) && (
        <UnsavedFoot
          label="Số chưa lưu"
          unit="số"
          count={edits.count}
          waiting={edits.waiting}
          main="Lưu"
          progress={edits.progress}
          saving={edits.saving}
          onSave={edits.save}
          onDrop={edits.drop}
        >
          {note && <NumberNote {...note} canWrite={canWrite} onType={edits.type} />}
        </UnsavedFoot>
      )}
      <HeroNumbers
        detail={detail}
        hero={wide ? undefined : detail.heroes.find((hero) => hero.heroId === opened)}
        typed={opened ? edits.typed.get(opened) : undefined}
        canWrite={canWrite}
        saving={edits.saving}
        onType={edits.type}
        onSave={edits.save}
        onClose={() => setOpened(null)}
      />
    </div>
  )
}
