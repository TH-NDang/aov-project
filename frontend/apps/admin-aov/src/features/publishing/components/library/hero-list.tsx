import { useEffect, useRef, type KeyboardEvent } from "react"
import { FilePenLine } from "lucide-react"
import { useSearchParams } from "react-router"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { HeroLine } from "@/components/hero-line"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { ROLES } from "@/lib/hero-types"
import type { useHeroList } from "../../api/use-hero-list"
import type { HeroListRow } from "../../model/hero-list"
import { heroPageLocation, patchHeroLocation, switchHeroLocation, type HeroScope } from "../../model/hero-location"
import { HeroListFilters } from "./hero-list-filters"
import "./hero-list.css"

const SCOPES: Record<HeroScope, string> = { all: "Tất cả", patch: "Patch này", editing: "Đang sửa" }
const EMPTY: Record<HeroScope, string> = {
  all: "Không có tướng nào",
  patch: "Patch này chưa đổi tướng nào",
  editing: "Không có tướng nào đang sửa",
}

/** The heroes to work on: found by name, by what the patch in play changed, or by what is still being edited. */
export function HeroList({
  list,
  current,
  search,
  onSearch,
}: {
  list: ReturnType<typeof useHeroList>
  current?: string
  search: string
  onSearch: (search: string) => void
}) {
  const [params, setParams] = useSearchParams()
  const { shown, scope } = list
  const rows = useRef<HTMLUListElement>(null)
  const rowOf = (id?: string) =>
    [...(rows.current?.querySelectorAll<HTMLElement>("[data-hero]") ?? [])].find((row) => row.dataset.hero === id)

  // The open hero stays in sight, also when a link opened it or the list was narrowed around it.
  const listed = shown.some((row) => row.id === current)
  useEffect(() => {
    if (listed) rowOf(current)?.scrollIntoView?.({ block: "nearest" })
  }, [current, listed])

  // Within the list ↑ and ↓ open the hero beside; elsewhere they keep scrolling the page.
  const step = (event: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (!by || event.ctrlKey || event.metaKey || event.altKey) return
    const at = shown.findIndex((row) => row.id === (event.target as HTMLElement).dataset.hero)
    const row = rowOf(shown[at < 0 ? 0 : at + by]?.id)
    event.preventDefault()
    row?.focus()
    if (current) row?.click()
  }

  return (
    <>
      <div className="hls-lead">
        <div className="flex items-center gap-2">
          <SearchField
            className="flex-1"
            label="Tìm tướng"
            placeholder="Tìm tướng"
            shortcut
            value={search}
            onChange={onSearch}
            onKeyDown={(event) => event.key === "ArrowDown" && step(event)}
          />
          <HeroListFilters />
        </div>
        <FilterTabs label="Nhóm tướng" className="hls-scopes">
          {(Object.keys(SCOPES) as HeroScope[]).map((key) => (
            <FilterTab
              key={key}
              active={key === scope}
              count={key === "all" ? undefined : list.counts[key]}
              onClick={() =>
                setParams((now) => patchHeroLocation(now, { list: key === "all" ? "" : key }), { replace: true })
              }
            >
              {SCOPES[key]}
            </FilterTab>
          ))}
        </FilterTabs>
      </div>
      {list.error ? (
        <ErrorState className="hls-state" error={list.error} onRetry={list.retry} />
      ) : list.pending ? (
        <LoadingState className="hls-state" />
      ) : (
        !shown.length && <EmptyState className="hls-state">{search ? EMPTY.all : EMPTY[scope]}</EmptyState>
      )}
      <ul ref={rows} className="hls-rows" onKeyDown={step}>
        {shown.map((row) => (
          <li key={row.id}>
            <HeroLine
              to={heroPageLocation(row.id, switchHeroLocation(params))}
              data-hero={row.id}
              current={row.id === current}
              faceUrl={row.headUrl}
              name={row.name}
              note={note(row, scope)}
            >
              <Mark row={row} />
            </HeroLine>
          </li>
        ))}
      </ul>
    </>
  )
}

/** The line under a name says why the hero is in the group being read. */
function note(row: HeroListRow, scope: HeroScope) {
  if (scope === "patch" && row.changed) return changeKindLabel(row.changed, "vi-VN")
  if (scope === "editing") {
    if (!row.draft) return "Chưa lưu lên máy chủ"
    return row.draft.missing ? `Còn thiếu ${row.draft.missing} mục` : "Sẵn sàng xuất bản"
  }
  if (!row.published) return "Chưa xuất bản"
  return row.roles.map((role) => ROLES[role]).join(", ")
}

function Mark({ row }: { row: HeroListRow }) {
  if (row.unsaved) return <span role="img" aria-label="Chưa lưu" title="Chưa lưu" className="hls-unsaved" />
  if (!row.draft) return null
  return (
    <FilePenLine role="img" aria-label="Có bản nháp" className="size-4 shrink-0 text-muted-foreground">
      <title>Có bản nháp</title>
    </FilePenLine>
  )
}
