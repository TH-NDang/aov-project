import { useEffect, useState, type ReactNode, type RefObject } from "react"
import { HeroFilterChips } from "../../../components/hero-filter-chips"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import type { HeroFilterGroup } from "../../../components/hero-filter-tiles"
import "./hero-finder-pin.css"

/**
 * Whether an element has gone up past the line under the header. A scroll listener rather than an intersection
 * observer, because a jump (a restored scroll, a link to the list) can carry it past the line without crossing it.
 */
function usePassed(target: RefObject<HTMLElement | null>, line: HTMLElement | null) {
  const [passed, setPassed] = useState(false)
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const element = target.current
      const top = line ? parseFloat(getComputedStyle(line).top) || 0 : 0
      setPassed(element ? element.getBoundingClientRect().bottom < top : false)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    // Capture catches a scroll of any element, whichever box ends up scrolling the page.
    document.addEventListener("scroll", schedule, { capture: true, passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      document.removeEventListener("scroll", schedule, { capture: true })
      window.removeEventListener("resize", schedule)
      cancelAnimationFrame(frame)
    }
  }, [target, line])
  return passed
}

/**
 * The finder of a wide page made small and pinned under the header once the finder itself has scrolled away: how many
 * heroes are shown, every filter as its mark, lit when chosen (a tooltip names it), the way back to all heroes as a cross and the order.
 * Down a long list the reader changes a filter or the order where they are, without scrolling back up.
 */
export function HeroFinderPin({
  finder,
  groups,
  count,
  onClear,
  order,
}: {
  finder: RefObject<HTMLElement | null>
  groups: readonly HeroFilterGroup[]
  count: ReactNode
  /** Clears every filter; left out while none is on. */
  onClear?: () => void
  order: ReactNode
}) {
  const { locale } = useWikiContext()
  const [room, setRoom] = useState<HTMLDivElement | null>(null)
  const passed = usePassed(finder, room)
  return (
    <div ref={setRoom} className="wiki-hero-pin-room">
      <div
        className="wiki-hero-pin"
        data-shown={passed || undefined}
        inert={!passed}
        role="group"
        aria-label={wikiText(locale, "Lọc nhanh", "Quick filters")}
      >
        <span className="wiki-hero-pin-count">{count}</span>
        <div className="wiki-hero-pin-groups">
          {groups.map((group) => (
            <HeroFilterChips
              key={group.key}
              layout="icons"
              quiet
              label={group.label}
              options={group.options}
              selected={group.selected}
              onToggle={group.toggle}
              counts={group.counts}
            />
          ))}
        </div>
        {onClear && (
          <WikiTip title={wikiText(locale, "Xóa bộ lọc", "Clear filters")} side="bottom">
            <button
              type="button"
              className="wiki-hero-pin-clear"
              aria-label={wikiText(locale, "Xóa bộ lọc", "Clear filters")}
              onClick={onClear}
            >
              <WikiIcon name="close" size={16} />
            </button>
          </WikiTip>
        )}
        {order}
      </div>
    </div>
  )
}
