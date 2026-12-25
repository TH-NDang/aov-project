import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { FilterChoices, FilterPopover } from "@/components/filter-popover"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { Segmented } from "@/components/segmented"
import { useListSteps } from "@/hooks/use-list-steps"
import { formatNumber } from "@/lib/text"
import { imageCounts, usageTotals, type ImageFilter, type LibraryImage } from "../../api/image-library-api"
import type { useLibraryImages } from "../../api/image-library-api"
import { imageTotals, kindsWithImages, tileShape } from "../../model/image-library"
import { usageStateHints, usageStateLabels, usageStates, type MediaUsageState } from "../../model/media-usage"
import type { ImagePicks } from "./use-image-picks"
import { ImageGrid } from "./image-grid"
import "./image-list.css"

/** The images of the library under what narrows them: without a source or all, by kind, by name and by use. */
export function ImageList({
  library,
  filter,
  search,
  onSearch,
  onFilter,
  picks,
  writable,
  open,
  beside,
  linkOf,
}: {
  library: ReturnType<typeof useLibraryImages>
  filter: ImageFilter
  search: string
  onSearch: (text: string) => void
  onFilter: (patch: Partial<Record<"type" | "needsCredit" | "usage", string>>) => void
  picks: ImagePicks
  writable: boolean
  open: string
  beside: boolean
  linkOf: (id: string) => string
}) {
  const { pages, images, total } = library
  const counts = useQuery(imageCounts)
  const uses = useQuery(usageTotals(filter))
  // While images are being chosen the arrows only move; opening each in passing would choose it.
  const { list, step, linkOf: tileOf } = useListSteps<HTMLUListElement>(beside && !!open && !picks.size)
  const listed = images.some((image) => image.id === open)
  // The open image stays in sight, also when a link opened it or the list was narrowed around it.
  useEffect(() => {
    if (listed) tileOf(open)?.scrollIntoView?.({ block: "nearest" })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `tileOf` only reads the list as it stands.
  }, [open, listed])

  // The numbers stand for the whole library, so a search or a filter by use leaves them out.
  const narrowed = !!filter.q || !!filter.usage
  const totals = counts.data && !narrowed ? imageTotals(counts.data, "") : undefined
  const kinds = counts.data ? kindsWithImages(counts.data, filter.missing, filter.type) : []
  /** Where the work goes on once a kind has all its sources. */
  const next = filter.missing && !narrowed ? kinds.find((kind) => kind.count && kind.type !== filter.type) : undefined
  const named = (label: string, count?: number) => (count === undefined ? label : `${label} ${formatNumber(count)}`)

  return (
    <>
      <div className="iml-lead">
        <div className="iml-tools">
          <SearchField
            shortcut
            className="iml-search"
            label="Tìm ảnh theo tướng, trang phục, trang bị"
            placeholder="Tìm tướng, trang phục, trang bị"
            value={search}
            onChange={onSearch}
            onKeyDown={(event) => event.key === "ArrowDown" && step(event)}
          />
          <Segmented
            label="Lọc theo nguồn"
            value={filter.missing ? "true" : "false"}
            options={[
              ["true", named("Thiếu nguồn", totals?.missing)],
              ["false", named("Tất cả", totals?.all)],
            ]}
            onChange={(needsCredit) => onFilter({ needsCredit })}
          />
          <FilterPopover
            label="Lọc theo nơi dùng"
            align="end"
            count={filter.usage ? 1 : 0}
            onClear={() => onFilter({ usage: "" })}
          >
            <FilterChoices<MediaUsageState>
              label="Nơi dùng"
              value={filter.usage}
              onChange={(usage) => onFilter({ usage })}
              options={usageStates.map((state) => [state, named(usageStateLabels[state], uses.data?.states[state])])}
            />
            {uses.data?.competitionChecked === false && (
              <p className="type-meta">Chưa đọc được giải đấu và trang cộng đồng, nên chưa tính ảnh dùng ở đó.</p>
            )}
          </FilterPopover>
        </div>
        {!!kinds.length && (
          <FilterTabs label="Loại ảnh" className="iml-kinds">
            <FilterTab active={!filter.type} onClick={() => onFilter({ type: "" })}>
              Mọi loại
            </FilterTab>
            {kinds.map(({ type, label, count }) => (
              <FilterTab
                key={type}
                active={type === filter.type}
                count={narrowed ? undefined : count}
                onClick={() => onFilter({ type })}
              >
                {label}
              </FilterTab>
            ))}
          </FilterTabs>
        )}
        {filter.usage && <p className="type-meta">{usageStateHints[filter.usage]}</p>}
        {writable && filter.missing && !!images.length && <PickAll picks={picks} total={total ?? 0} />}
      </div>
      {pages.isPending ? (
        <LoadingState className="iml-state" />
      ) : pages.isError && !images.length ? (
        <ErrorState className="iml-state" error={pages.error} onRetry={() => void pages.refetch()} />
      ) : (
        !images.length && (
          <div className="iml-state">
            <EmptyState>
              {narrowed
                ? "Không có ảnh nào khớp."
                : filter.missing
                  ? filter.type
                    ? "Loại này đã đủ nguồn."
                    : "Ảnh nào cũng đã có nguồn."
                  : "Chưa có ảnh nào."}
            </EmptyState>
            {next && (
              <Button type="button" variant="outline" size="sm" onClick={() => onFilter({ type: next.type })}>
                {next.label} còn thiếu {formatNumber(next.count)}
              </Button>
            )}
          </div>
        )
      )}
      {!!images.length && (
        <ImageGrid
          images={images}
          shape={tileShape(filter.type)}
          open={open}
          beside={beside}
          linkOf={linkOf}
          picked={writable ? picks.ids : null}
          marksGaps={!filter.missing}
          onPick={(image: LibraryImage, range) => picks.toggle(image, range)}
          list={list}
          onStep={step}
        />
      )}
      <InfiniteScroll key={JSON.stringify(filter)} query={pages} label="Đang tải thêm ảnh" />
    </>
  )
}

/** Chooses every image of the filter, also those not scrolled to yet. */
function PickAll({ picks, total }: { picks: ImagePicks; total: number }) {
  const all = picks.size > 0 && picks.size >= total
  return (
    <label className="iml-all type-label">
      <input
        type="checkbox"
        checked={all}
        disabled={picks.reading}
        ref={(box) => {
          if (box) box.indeterminate = picks.size > 0 && !all
        }}
        onChange={() => (picks.size ? picks.clear() : picks.takeAll())}
      />
      {picks.reading
        ? "Đang chọn…"
        : picks.size
          ? `Đã chọn ${formatNumber(picks.size)} ảnh`
          : `Chọn cả ${formatNumber(total)} ảnh`}
    </label>
  )
}
