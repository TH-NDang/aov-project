import { useMemo, useRef } from "react"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { NativeSelect } from "@/components/native-select"
import { PartedHead } from "@/components/parted-head"
import { SearchField } from "@/components/search-field"
import { UnsavedFoot } from "@/components/unsaved-foot"
import { useSaveKeys } from "@/hooks/use-save-keys"
import { useSearchParam } from "@/hooks/use-search-param"
import { errorMessage } from "@/lib/api/errors"
import { listedRows, NAME_COLUMNS } from "./hero-names-model"
import { HeroNamesSheet } from "./hero-names-sheet"
import { useHeroNames } from "./use-hero-names"
import "./hero-names-page.css"

/**
 * What every hero is called outside the Wiki's own pages: the name in other markets, and the former and short names
 * readers search with. A hero's page, its title for search engines and the Wiki's search read them from here.
 */
export function HeroNamesPage() {
  const names = useHeroNames()
  const compact = usePageLayout() === "compact"
  const [query, setQuery] = useSearchParam("q")
  const [lackingParam, setLacking] = useSearchParam("lacking")
  const [columnParam, setColumn] = useSearchParam("column", "TW")
  const pane = useRef<HTMLDivElement>(null)
  useSaveKeys({ ready: names.count > 0, saving: names.saving, save: names.save }, pane, "[data-hero-name]")

  const lacking = lackingParam === "TW"
  const column = NAME_COLUMNS.find(({ key }) => key === columnParam) ?? NAME_COLUMNS[0]!
  const listed = useMemo(() => listedRows(names.rows, query, lacking ? "TW" : null), [names.rows, query, lacking])
  const left = useMemo(() => listedRows(names.rows, "", "TW").length, [names.rows])

  return (
    <div className="hnp">
      <PartedHead title="Ngôn ngữ">
        <SearchField
          shortcut
          className="hnp-search"
          label="Tìm tướng theo tên bất kỳ"
          placeholder="Tìm…"
          value={query}
          onChange={setQuery}
        />
      </PartedHead>
      <div className="hnp-bar">
        {/* A phone types one column at a time. */}
        {compact && (
          <NativeSelect
            aria-label="Cột đang sửa"
            value={column.key}
            onChange={(event) => setColumn(event.target.value)}
          >
            {NAME_COLUMNS.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </NativeSelect>
        )}
        <FilterTabs label="Tướng" className="hnp-filters">
          <FilterTab active={!lacking} count={names.rows.length} onClick={() => setLacking("")}>
            Tất cả
          </FilterTab>
          <FilterTab active={lacking} count={left} onClick={() => setLacking("TW")}>
            Thiếu tên Đài Loan
          </FilterTab>
        </FilterTabs>
        {(!compact || column.holds === "aliases") && (
          <p className="hnp-hint type-meta">Tên khác cách nhau bằng dấu phẩy, tên đầu tiên vào tiêu đề trên Google</p>
        )}
      </div>
      <div ref={pane} className="hnp-list">
        {names.pending ? (
          <p className="hnp-note type-meta">Đang tải…</p>
        ) : names.error ? (
          <p role="alert" className="hnp-note type-body text-destructive">
            {errorMessage(names.error)}
          </p>
        ) : (
          <>
            {!names.mayEdit && <p className="hnp-note type-meta">Tài khoản chưa có quyền sửa tên.</p>}
            <HeroNamesSheet
              rows={listed}
              scope={`${query}|${lacking}`}
              columns={compact ? [column] : NAME_COLUMNS}
              names={names}
            />
          </>
        )}
      </div>
      <UnsavedFoot
        label="Tên chưa lưu"
        unit="tên"
        count={names.count}
        waiting={0}
        main="Lưu"
        progress={null}
        saving={names.saving}
        onSave={names.save}
        onDrop={names.drop}
      />
    </div>
  )
}
