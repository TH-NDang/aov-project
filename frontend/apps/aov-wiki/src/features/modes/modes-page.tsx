import { useEffect, useMemo, useRef } from "react"
import { MODE_PARAMS, readParam, writeParam } from "../../lib/search-params"
import { useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { CatalogHeading } from "../../layout/catalog-heading"
import { modeCardsQuery, type ModeCard } from "./mode-api"
import { ModeLead } from "./mode-lead"
import { GROUP_NAMES } from "./mode-ui"
import { ModesWall, ModesWallSkeleton } from "./modes-wall"
import "./modes.css"
import "./mode-pages.css"

type Filter = "all" | "PVP" | "ENTERTAINMENT" | "guide"

const FILTERS: { key: Filter; label: string; english: string }[] = [
  { key: "all", label: "Tất cả", english: "All" },
  { key: "PVP", label: "PVP", english: "PVP" },
  { key: "ENTERTAINMENT", label: "Giải trí", english: "Casual" },
  { key: "guide", label: "Có cẩm nang", english: "Has a guide" },
]

const GROUPS = ["PVP", "ENTERTAINMENT"] as const
/** The modes until they load; one array, so the filtered list is not worked out again on every render. */
const NO_MODES: ModeCard[] = []

/**
 * Every published game mode. A mode with a guide leads the page as a wide card that also opens each part of its guide;
 * the others stand on a wall of tiles by the game's groups. The chips narrow both: they end the title's line on wide
 * screens and open the page on phones, whose header names it.
 */
export function ModesPage() {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const wide = usePageLayout() === "wide"
  const [params, setParams] = useSearchParams()
  const filter = (FILTERS.find((item) => item.key === readParam(params, MODE_PARAMS.filter))?.key ?? "all") as Filter
  const modes = useQuery(modeCardsQuery(locale))
  const all = modes.data?.items ?? NO_MODES

  const visible = useMemo(() => {
    return all.filter((mode) => {
      if (filter === "PVP" || filter === "ENTERTAINMENT") return mode.group === filter
      if (filter === "guide") return mode.hasGuide
      return true
    })
  }, [all, filter])
  const guides = visible.filter((mode) => mode.hasGuide)
  const chips = useRef<HTMLDivElement>(null)
  // On a narrow row the chosen chip may sit past the edge: bring it into view without moving the page.
  useEffect(() => {
    const row = chips.current
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!row || !chosen) return
    const box = row.getBoundingClientRect()
    const chip = chosen.getBoundingClientRect()
    row.scrollLeft += chip.left - box.left - (box.width - chip.width) / 2
  }, [filter])

  function setFilter(value: string | null) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        writeParam(next, MODE_PARAMS.filter, value)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }

  const filters = (
    <div className="wiki-mode-filter-bar" role="group" aria-label={text("Lọc chế độ", "Filter modes")}>
      <div ref={chips} className="wiki-mode-chip-row">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            className="wiki-mode-chip"
            aria-pressed={filter === item.key}
            onClick={() => setFilter(item.key === "all" ? null : item.key)}
          >
            {text(item.label, item.english)}
          </button>
        ))}
      </div>
    </div>
  )

  const head = (
    <CatalogHeading
      title={text("Chế độ chơi", "Game modes")}
      count={all.length || undefined}
      action={wide && filters}
    />
  )

  if (modes.isPending)
    return (
      <>
        {head}
        <div className="wiki-mode-page wiki-mode-index">
          {!wide && filters}
          <div role="status" aria-label={text("Đang tải danh sách chế độ", "Loading the list of modes")}>
            <ModesWallSkeleton />
          </div>
        </div>
      </>
    )

  return (
    <>
      {head}
      <div className="wiki-mode-page wiki-mode-index">
        {!wide && filters}
        {modes.isError ? (
          <div className="wiki-mode-notice wiki-mascot-state" role="alert">
            <h2>{text("Chưa tải được danh sách chế độ", "The list of modes could not be loaded")}</h2>
            <button type="button" className="wiki-mode-chip" onClick={() => modes.refetch()}>
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : all.length === 0 ? (
          <p className="wiki-mode-notice wiki-mascot-state" role="status">
            {text("Chưa có chế độ nào.", "No modes yet.")}
          </p>
        ) : visible.length === 0 ? (
          <div className="wiki-mode-notice wiki-mascot-state" role="status">
            <h2>{text("Không có chế độ nào khớp", "No mode matches")}</h2>
            <p>{text("Thử bỏ bộ lọc đang chọn.", "Try clearing the filter.")}</p>
            <button type="button" className="wiki-mode-chip" onClick={() => setFilter(null)}>
              {text("Xóa bộ lọc", "Clear filters")}
            </button>
          </div>
        ) : (
          <>
            {guides.map((mode) => (
              <ModeLead key={mode.code} mode={mode} />
            ))}
            {GROUPS.map((group) => {
              const entries = visible.filter((mode) => mode.group === group && !mode.hasGuide)
              if (!entries.length) return null
              return (
                <section key={group} className="wiki-modes-wall-group" aria-labelledby={`modes-${group}`}>
                  <h2 id={`modes-${group}`}>
                    {text(GROUP_NAMES[group][0], GROUP_NAMES[group][1])}
                    <small>{entries.length}</small>
                  </h2>
                  <ModesWall modes={entries} />
                </section>
              )
            })}
          </>
        )}
      </div>
    </>
  )
}
