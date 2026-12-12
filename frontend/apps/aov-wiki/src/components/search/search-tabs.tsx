import { useEffect, useRef, useState } from "react"
import { useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../wiki-icon"
import { SEARCH_KIND_NAMES, type SearchKind } from "./search-entries"
import "./search-tabs.css"

export type SearchTab = SearchKind | "all"

/** Which ends of a sideways row hide more of it. */
function hiddenEnds(row: HTMLElement) {
  const max = row.scrollWidth - row.clientWidth
  return { start: row.scrollLeft > 1, end: row.scrollLeft < max - 1 }
}

/**
 * The tabs of a typed search, "All" then one per kind with its count, in one row. When the kinds do not fit, the row
 * scrolls sideways: the end that hides more fades out and holds an arrow that slides the row, a mouse wheel slides it
 * too, and the chosen tab is brought into view. Pressing a tab keeps the focus in the field, so the panel stays open.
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
  const row = useRef<HTMLDivElement>(null)
  const [ends, setEnds] = useState({ start: false, end: false })

  useEffect(() => {
    const element = row.current
    if (!element) return
    const measure = () =>
      setEnds((current) => {
        const next = hiddenEnds(element)
        return next.start === current.start && next.end === current.end ? current : next
      })
    measure()
    // A wheel turned over the row slides it, rather than the page behind the panel.
    const slide = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      const { start, end } = hiddenEnds(element)
      if ((event.deltaY < 0 && !start) || (event.deltaY > 0 && !end)) return
      event.preventDefault()
      element.scrollLeft += event.deltaY
    }
    element.addEventListener("scroll", measure, { passive: true })
    element.addEventListener("wheel", slide, { passive: false })
    const resize = new ResizeObserver(measure)
    resize.observe(element)
    return () => {
      element.removeEventListener("scroll", measure)
      element.removeEventListener("wheel", slide)
      resize.disconnect()
    }
  }, [kinds.length])

  // The chosen tab is kept in view, clear of the faded ends.
  useEffect(() => {
    const element = row.current
    const chosen = element?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!element || !chosen) return
    const room = 40
    const left = chosen.offsetLeft - element.offsetLeft
    if (left - room < element.scrollLeft) element.scrollTo({ left: left - room, behavior: "smooth" })
    else if (left + chosen.offsetWidth + room > element.scrollLeft + element.clientWidth)
      element.scrollTo({ left: left + chosen.offsetWidth + room - element.clientWidth, behavior: "smooth" })
  }, [tab])

  const slideBy = (direction: 1 | -1) => {
    const element = row.current
    if (element) element.scrollBy({ left: direction * element.clientWidth * 0.6, behavior: "smooth" })
  }

  return (
    <div className="wiki-search-tabs" data-start={ends.start || undefined} data-end={ends.end || undefined}>
      <div
        ref={row}
        className="wiki-search-tabs-row"
        role="group"
        aria-label={text("Loại kết quả", "Kind of result")}
        // Keeps the focus in the field while a tab is pressed, so the panel stays open.
        onMouseDown={(event) => event.preventDefault()}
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
      </div>
      {(["start", "end"] as const).map((end) => (
        <button
          key={end}
          type="button"
          className="wiki-search-tabs-slide"
          data-end={end}
          hidden={!ends[end]}
          tabIndex={-1}
          aria-hidden="true"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => slideBy(end === "start" ? -1 : 1)}
        >
          <WikiIcon name={end === "start" ? "chevronLeft" : "chevronRight"} size={16} />
        </button>
      ))}
    </div>
  )
}
