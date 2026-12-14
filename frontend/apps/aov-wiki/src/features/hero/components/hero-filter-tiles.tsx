import { useWikiContext, wikiText } from "../../../context/wiki-context"
import type { HeroFilterOption } from "../../../lib/hero-classifications"
import { HeroGlyph } from "../../../components/hero-glyph"
import "./hero-filter-tiles.css"

/** One group of filters as the library hands it to its finders. */
export interface HeroFilterGroup {
  key: "position" | "role" | "difficulty" | "changed"
  label: string
  options: readonly HeroFilterOption<string>[]
  selected: readonly string[]
  counts: ReadonlyMap<string, number>
  toggle: (value: string) => void
}

/**
 * One group of hero filters as tiles for a finger in a bottom sheet: each choice its mark, its full name and how many
 * heroes it would show with the other filters kept. A tile applies as it is tapped; one that would show no hero is
 * dimmed but can still be chosen.
 */
export function HeroFilterTiles<Value extends string>({
  label,
  options,
  selected,
  onToggle,
  counts,
}: {
  label: string
  options: readonly HeroFilterOption<Value>[]
  selected: readonly Value[]
  onToggle: (value: Value) => void
  counts: ReadonlyMap<Value, number>
}) {
  const { locale } = useWikiContext()
  return (
    <div
      className="wiki-hero-filter-tiles"
      role="group"
      aria-label={wikiText(locale, `Lọc theo ${label.toLowerCase()}`, `Filter by ${label.toLowerCase()}`)}
    >
      {options.map((option) => {
        const count = counts.get(option.value) ?? 0
        const chosen = selected.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            className="wiki-hero-filter-tile"
            aria-pressed={chosen}
            aria-label={wikiText(locale, `${option.label}, ${count} tướng`, `${option.label}, ${count} heroes`)}
            data-empty={(count === 0 && !chosen) || undefined}
            onClick={() => onToggle(option.value)}
          >
            <HeroGlyph name={option.glyph} />
            <span className="wiki-hero-filter-tile-name" aria-hidden="true">
              {option.label}
            </span>
            <span className="wiki-hero-filter-tile-count" aria-hidden="true">
              {count}
            </span>
          </button>
        )
      })}
    </div>
  )
}
