import { useRef, type KeyboardEvent } from "react"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import type { HeroSort } from "../../../lib/hero-order"
import { HeroSortMark, sortName } from "./hero-sort-mark"
import "./hero-sort-bar.css"

/**
 * Every order of the library laid out on a wide page, each its mark and its name, so one click changes the order. The
 * order in force is lit like a chosen filter; the arrow keys move between the orders, as in any group of radio buttons.
 * Only the orders the data can fill are offered, and the bar is left out while the name is the only one.
 */
export function HeroSortBar({
  sorts,
  sort,
  onChange,
}: {
  sorts: readonly HeroSort[]
  sort: HeroSort
  onChange: (sort: HeroSort) => void
}) {
  const { locale } = useWikiContext()
  const group = useRef<HTMLDivElement>(null)
  if (sorts.length < 2) return null

  const step = (event: KeyboardEvent<HTMLButtonElement>, at: number) => {
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!move) return
    event.preventDefault()
    const next = sorts[(at + move + sorts.length) % sorts.length]!
    onChange(next)
    group.current?.querySelector<HTMLButtonElement>(`[data-sort="${next}"]`)?.focus()
  }
  const title = wikiText(locale, "Xếp theo", "Sort by")
  return (
    <div className="wiki-hero-sort-bar">
      <span className="wiki-hero-sort-bar-label" aria-hidden="true">
        {title}
      </span>
      <div ref={group} className="wiki-hero-sort-bar-options" role="radiogroup" aria-label={title}>
        {sorts.map((value, at) => (
          <button
            key={value}
            type="button"
            role="radio"
            data-sort={value}
            aria-checked={value === sort}
            tabIndex={value === sort ? 0 : -1}
            className="wiki-hero-sort-bar-option"
            onClick={() => onChange(value)}
            onKeyDown={(event) => step(event, at)}
          >
            <HeroSortMark sort={value} className="wiki-hero-sort-bar-mark" />
            {sortName(locale, value)}
          </button>
        ))}
      </div>
    </div>
  )
}
