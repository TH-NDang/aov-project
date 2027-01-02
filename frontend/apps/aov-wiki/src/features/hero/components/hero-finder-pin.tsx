import { useEffect, useState, type ReactNode, type RefObject } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { HeroGlyph } from "../../../components/hero-glyph"
import type { HeroFilterGroup } from "../../../components/hero-filter-tiles"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import { heroOptionShort } from "../../../lib/hero-classifications"
import { filterFace } from "./hero-filter-face"
import "./hero-finder-pin.css"

/**
 * Whether the finder has gone up behind the place of the bar that takes over from it. A scroll listener rather than an
 * intersection observer, because a jump (a restored scroll, a link to the list) can carry it past without crossing.
 */
function usePassed(target: RefObject<HTMLElement | null>, bar: HTMLElement | null) {
  const [passed, setPassed] = useState(false)
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const element = target.current
      const room = bar?.parentElement
      const foot = bar && room ? (parseFloat(getComputedStyle(room).top) || 0) + bar.offsetHeight : 0
      setPassed(element ? element.getBoundingClientRect().bottom < foot : false)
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
  }, [target, bar])
  return passed
}

/** Groups behind one name: a field that shows what is chosen and opens the choices, each with how many it would show. */
function PinMenu({
  groups,
  name,
  idle,
  ready,
}: {
  groups: readonly HeroFilterGroup[]
  name: string
  idle: ReactNode
  /** Whether the bar is on show: its menu goes away with it. */
  ready: boolean
}) {
  const { locale } = useWikiContext()
  const [open, setOpen] = useState(false)
  const face = filterFace(groups, idle, name)
  return (
    <Popover open={open && ready} onOpenChange={setOpen}>
      <PopoverTrigger className="wiki-hero-pin-field" data-chosen={face.chosen || undefined}>
        <span className="wiki-hero-pin-mark">{face.mark}</span>
        {face.name}
        {face.count > 1 && <b>{face.count}</b>}
        <WikiIcon name="chevron" size={14} className="wiki-hero-pin-chevron" />
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} drawerTitle={name} className="wiki-hero-pin-menu">
        {groups.map((group) => (
          <div
            key={group.key}
            role="group"
            aria-label={wikiText(
              locale,
              `Lọc theo ${group.label.toLowerCase()}`,
              `Filter by ${group.label.toLowerCase()}`,
            )}
          >
            {groups.length > 1 && (
              <span className="wiki-hero-pin-menu-label" aria-hidden="true">
                {group.label}
              </span>
            )}
            {group.options.map((option) => {
              const chosen = group.selected.includes(option.value)
              const count = group.counts.get(option.value) ?? 0
              return (
                <button
                  key={option.value}
                  type="button"
                  className="wiki-hero-pin-choice"
                  aria-pressed={chosen}
                  data-empty={(count === 0 && !chosen) || undefined}
                  onClick={() => group.toggle(option.value)}
                >
                  <HeroGlyph name={option.glyph} />
                  <span>{option.label}</span>
                  <small>{count}</small>
                  <WikiIcon name="check" size={16} className="wiki-hero-pin-check" />
                </button>
              )
            })}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  )
}

/**
 * The finder of a wide page as one line under the header, once the finder itself has scrolled away: how many heroes are
 * shown, the lanes by name, the other filters behind their names, the way back to every hero and the order. Every choice
 * is in words (owner, 02/01/2027: it was a floating box of fifteen marks until then).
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
  const [bar, setBar] = useState<HTMLDivElement | null>(null)
  const passed = usePassed(finder, bar)
  const lanes = groups.find((group) => group.key === "position")
  const roles = groups.filter((group) => group.key === "role")
  const more = groups.filter((group) => group.key === "difficulty" || group.key === "changed")
  return (
    <div className="wiki-hero-pin-room">
      <div
        ref={setBar}
        className="wiki-hero-pin"
        data-shown={passed || undefined}
        inert={!passed}
        role="group"
        aria-label={wikiText(locale, "Lọc nhanh", "Quick filters")}
      >
        <span className="wiki-hero-pin-count">{count}</span>
        {lanes && (
          <div className="wiki-hero-pin-group" role="group" aria-label={lanes.label}>
            {lanes.options.map((option) => {
              const chosen = lanes.selected.includes(option.value)
              return (
                <button
                  key={option.value}
                  type="button"
                  className="wiki-hero-pin-field"
                  aria-pressed={chosen}
                  data-chosen={chosen || undefined}
                  data-empty={lanes.counts.get(option.value) === 0 || undefined}
                  onClick={() => lanes.toggle(option.value)}
                >
                  <span className="wiki-hero-pin-mark">
                    <HeroGlyph name={option.glyph} />
                  </span>
                  {heroOptionShort(option)}
                </button>
              )
            })}
          </div>
        )}
        <div className="wiki-hero-pin-group">
          <PinMenu groups={roles} name={roles[0]?.label ?? ""} idle={<HeroGlyph name="warrior" />} ready={passed} />
          {more.length > 0 && (
            <PinMenu
              groups={more}
              name={wikiText(locale, "Lọc thêm", "More")}
              idle={<HeroGlyph name="medium" />}
              ready={passed}
            />
          )}
        </div>
        <div className="wiki-hero-pin-end">
          {onClear && (
            <button
              type="button"
              className="wiki-hero-pin-field"
              aria-label={wikiText(locale, "Xóa bộ lọc", "Clear filters")}
              onClick={onClear}
            >
              <WikiIcon name="close" size={14} />
              <span className="wiki-hero-pin-clear">{wikiText(locale, "Xóa", "Clear")}</span>
            </button>
          )}
          {order}
        </div>
      </div>
    </div>
  )
}
