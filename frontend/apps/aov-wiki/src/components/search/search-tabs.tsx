import { useWikiText } from "../../context/wiki-context"
import { SlideRow } from "../slide-row"
import { SEARCH_KIND_NAMES, type SearchKind } from "./search-entries"
import "./search-tabs.css"

export type SearchTab = SearchKind | "all"

/**
 * The tabs of a typed search, "All" then one per kind with its count, in one row that slides sideways when the kinds
 * do not fit. Pressing a tab keeps the focus in the field, so the panel stays open.
 */
export function SearchTabs({
  kinds,
  tab,
  onTab,
}: {
  kinds: { kind: SearchKind; count: number }[]
  tab: SearchTab
  onTab: (tab: SearchTab) => void
}) {
  const text = useWikiText()
  return (
    <SlideRow
      className="wiki-search-tabs"
      chosen={tab}
      wheel
      row={{
        className: "wiki-search-tabs-row",
        role: "group",
        "aria-label": text("Loại kết quả", "Kind of result"),
        // Keeps the focus in the field while a tab is pressed, so the panel stays open.
        onMouseDown: (event) => event.preventDefault(),
      }}
    >
      <button type="button" aria-pressed={tab === "all"} onClick={() => onTab("all")}>
        {text("Tất cả", "All")}
      </button>
      {kinds.map(({ kind, count }) => (
        <button key={kind} type="button" aria-pressed={tab === kind} onClick={() => onTab(kind)}>
          {text(...SEARCH_KIND_NAMES[kind])}
          <small>{count}</small>
        </button>
      ))}
    </SlideRow>
  )
}
