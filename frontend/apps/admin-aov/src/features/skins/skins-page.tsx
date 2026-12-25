import { useMemo, useRef, useState } from "react"
import { BadgeCheck } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { useSession } from "@/app/auth/auth-gate"
import { PartedHead } from "@/components/parted-head"
import { SearchField } from "@/components/search-field"
import { ToolSheet } from "@/components/tool-sheet"
import { UnsavedFoot } from "@/components/unsaved-foot"
import { useSaveKeys } from "@/hooks/use-save-keys"
import { useSearchParam } from "@/hooks/use-search-param"
import { errorMessage } from "@/lib/api/errors"
import { stepOnEnter } from "@/lib/step-on-enter"
import { ReleaseForm } from "@/features/publishing/components/skins/release-form"
import { SkinGroup } from "./skin-group"
import { useSkinSheet } from "./skins-api"
import { groupsInView, knownEnglish, SHEET_VIEWS, viewCounts, type SheetRow, type SheetView } from "./skins-model"
import { useDateReview } from "./use-date-review"
import { useTypedCells } from "./use-typed-cells"
import "./skins-page.css"

const EMPTY: Record<SheetView, string> = {
  date: "Mục nào cũng đã có ngày.",
  wait: "Hết ngày chờ duyệt.",
  english: "Trang phục nào cũng đã có tên tiếng Anh.",
  badge: "Trang phục nào cũng đã có bậc.",
  all: "Chưa có trang phục nào.",
}

/**
 * Every skin in one sheet, hero by hero, with what an editor fills in for many at once: when it came out in Vietnam
 * (ADR-053), its badge and its English name. What is typed is saved together.
 */
export function SkinsPage() {
  const { groups, read } = useSkinSheet()
  const edits = useTypedCells()
  const approve = useDateReview()
  const [asked, setView] = useSearchParam("show", "date")
  const view = SHEET_VIEWS.find(({ value }) => value === asked)?.value ?? "date"
  const [query, setQuery] = useSearchParam("q")
  const [opened, setOpened] = useState<SheetRow | null>(null)
  const pane = useRef<HTMLDivElement>(null)

  const capabilities = useSession().actor?.capabilities
  const may = useMemo(() => {
    const dates = capabilities?.includes("hero:write") ?? false
    return { dates, skins: dates && (capabilities?.includes("hero:publish") ?? false) }
  }, [capabilities])
  const counts = useMemo(() => viewCounts(groups, query), [groups, query])
  const listed = useMemo(() => groupsInView(groups, view, query), [groups, view, query])
  const known = useMemo(() => knownEnglish(groups), [groups])
  const { rows: shown, loader } = useRevealedRows(listed, `${view}|${query}`, 10)
  useSaveKeys(edits, pane, "[data-cell]")

  return (
    <div className="sks">
      <PartedHead title="Tướng" within="/skins">
        <Button asChild variant="ghost" className="sks-badges">
          <Link to="/skins/badges">
            <BadgeCheck aria-hidden /> Bậc trang phục
          </Link>
        </Button>
        <SearchField
          shortcut
          className="sks-search"
          label="Tìm theo trang phục, tướng hoặc bậc"
          placeholder="Tìm…"
          value={query}
          onChange={setQuery}
        />
      </PartedHead>
      <FilterTabs label="Lọc trang phục" className="sks-views">
        {SHEET_VIEWS.map(({ value, label }) => (
          <FilterTab
            key={value}
            active={value === view}
            count={groups.length ? counts[value] : undefined}
            onClick={() => {
              setView(value)
              pane.current?.scrollTo({ top: 0 })
            }}
          >
            {label}
          </FilterTab>
        ))}
      </FilterTabs>
      <div
        ref={pane}
        className="sks-sheet"
        data-view={view}
        onKeyDown={(event) => {
          const cell = (event.target as HTMLElement).dataset.cell === "english" ? "english" : "date"
          stepOnEnter(event, `[data-cell="${cell}"]`)
        }}
      >
        <div className="sks-head type-meta" aria-hidden>
          <span>Trang phục</span>
          <span data-cell-of="badge">Bậc</span>
          <span data-cell-of="date">Ra mắt ở Việt Nam</span>
          <span data-cell-of="english">Tên tiếng Anh</span>
        </div>
        {read.isPending ? (
          <p className="sks-note type-meta">Đang tải…</p>
        ) : read.isLoadingError ? (
          <p role="alert" className="sks-note type-body text-destructive">
            {errorMessage(read.error)}
          </p>
        ) : !listed.length ? (
          <p className="sks-note type-body">{query.trim() ? "Không có mục nào khớp." : EMPTY[view]}</p>
        ) : (
          <ul>
            {shown.map((group) => (
              <SkinGroup
                key={group.id}
                group={group}
                typed={edits.typed}
                known={known}
                may={may}
                approvesAll={view === "wait" || view === "all"}
                onType={edits.type}
                onOpen={setOpened}
                onApprove={approve}
              />
            ))}
          </ul>
        )}
        <InfiniteScroll query={loader} label="Đang tải thêm" />
      </div>
      <UnsavedFoot
        label="Ô chưa lưu"
        unit="ô"
        count={edits.count}
        waiting={edits.waiting}
        main="Lưu"
        progress={edits.progress}
        saving={edits.saving}
        onSave={edits.save}
        onDrop={edits.drop}
      />
      <ToolSheet title={opened?.title ?? ""} open={!!opened} onClose={() => setOpened(null)}>
        {opened && (
          <ReleaseForm
            key={opened.key}
            className="sks-form"
            heroId={opened.heroId}
            skinKey={opened.skinKey}
            value={opened.release}
            subject={opened.title}
            onClose={() => setOpened(null)}
          />
        )}
      </ToolSheet>
    </div>
  )
}
