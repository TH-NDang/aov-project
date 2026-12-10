import { useMemo } from "react"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { useSession } from "@/app/auth/auth-gate"
import { Page, PageHeader } from "@/components/page-header"
import { SearchField } from "@/components/search-field"
import { useSearchParam } from "@/hooks/use-search-param"
import { errorMessage } from "@/lib/api/errors"
import { useMarketReleases, useReleaseCatalog } from "./release-dates-api"
import {
  filterReleaseRows,
  releaseCounts,
  releaseRows,
  releaseStates,
  releaseSubjects,
  type ReleaseState,
  type ReleaseSubject,
} from "./release-dates-model"
import { ReleaseDateRow } from "./release-date-row"
import "./release-dates-page.css"

/**
 * When each hero and skin came out in Vietnam (ADR-053), for checking: dates collected from patch notes and official
 * videos wait under "Chờ duyệt" until an editor opens their sources and marks them; "Chưa có ngày" lists what is still
 * unknown. Each row is edited in place, and the same date shows on the hero's own page.
 */
export function ReleaseDatesPage() {
  const canWrite = useSession().actor?.capabilities.includes("hero:write") ?? false
  const catalog = useReleaseCatalog()
  const releases = useMarketReleases()
  const [stateParam, setState] = useSearchParam("state", "pending")
  const state = (releaseStates.some((option) => option.value === stateParam) ? stateParam : "pending") as ReleaseState
  const [subjectParam, setSubject] = useSearchParam("subject", "all")
  const subject = (
    releaseSubjects.some((option) => option.value === subjectParam) ? subjectParam : "all"
  ) as ReleaseSubject
  const [query, setQuery] = useSearchParam("q")

  const rows = useMemo(
    () => releaseRows(catalog.data?.heroes ?? [], catalog.data?.skins ?? [], releases.data?.items ?? []),
    [catalog.data, releases.data],
  )
  const counts = useMemo(() => releaseCounts(rows, subject, query), [rows, subject, query])
  const listed = useMemo(() => filterReleaseRows(rows, state, subject, query), [rows, state, subject, query])
  const { rows: shown, loader } = useRevealedRows(listed, `${state}|${subject}|${query}`, 30)
  const failed = catalog.error ?? releases.error

  return (
    <Page>
      <PageHeader
        title="Ngày ra mắt"
        description="Ngày tướng và trang phục ra mắt ở Việt Nam. Mở nguồn để đối chiếu rồi bấm Duyệt."
        search={
          <SearchField
            placement="header"
            shortcut
            value={query}
            onChange={setQuery}
            label="Tìm tướng, trang phục hoặc bậc"
            placeholder="Tìm"
          />
        }
      />
      <div className="rel-page-filters">
        <FilterTabs label="Trạng thái">
          {releaseStates.map((option) => (
            <FilterTab
              key={option.value}
              active={state === option.value}
              count={catalog.data && releases.data ? counts[option.value] : undefined}
              onClick={() => setState(option.value === "pending" ? null : option.value)}
            >
              {option.label}
            </FilterTab>
          ))}
        </FilterTabs>
        <FilterTabs label="Loại">
          {releaseSubjects.map((option) => (
            <FilterTab
              key={option.value}
              active={subject === option.value}
              onClick={() => setSubject(option.value === "all" ? null : option.value)}
            >
              {option.label}
            </FilterTab>
          ))}
        </FilterTabs>
      </div>

      {failed ? (
        <p role="alert" className="rounded-lg border border-destructive/30 p-3 type-body text-destructive">
          {errorMessage(failed)}
        </p>
      ) : catalog.isPending || releases.isPending ? (
        <p className="type-meta">Đang tải…</p>
      ) : (
        <>
          {!listed.length && (
            <p className="rel-page-empty type-body">
              {query.trim()
                ? "Không có mục nào khớp."
                : state === "pending"
                  ? "Không còn ngày nào chờ duyệt."
                  : state === "reviewed"
                    ? "Chưa duyệt ngày nào."
                    : "Mục nào cũng đã có ngày."}
            </p>
          )}
          <ul className="rel-page-list">
            {shown.map((row) => (
              <ReleaseDateRow key={row.key} row={row} canWrite={canWrite} />
            ))}
          </ul>
          <InfiniteScroll query={loader} label="Đang tải thêm" />
        </>
      )}
    </Page>
  )
}
