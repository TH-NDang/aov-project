import { MapGlyph } from "@aov/ui/components/battle-map-glyph"
import { CATEGORY_NAMES, type Category, type MapContent } from "@aov/ui/lib/battle-map"
import { useWikiText } from "../../../context/wiki-context"
import { KIND_GLYPHS, KINDS } from "./map-kinds"
import "./map-filter.css"

/**
 * What the board shows, as one row above it: every place, or one kind in full over the faint rest, and at the end the
 * switch for the names of the areas. A lane or a mark of the match lights the board its own way, so then no kind is lit.
 */
export function MapFilter({
  content,
  shown,
  onShow,
  areas,
  onAreas,
}: {
  content: MapContent
  /** The kind shown, `null` for every place, `undefined` while the board shows something else. */
  shown: Category | null | undefined
  onShow: (kind: Category | null) => void
  areas: boolean
  onAreas: (on: boolean) => void
}) {
  const text = useWikiText()
  const kinds = KINDS.filter((kind) => content.objects.some((object) => object.category === kind))
  return (
    <div className="wiki-map-filter" role="group" aria-label={text("Hiện trên bản đồ", "Shown on the map")}>
      <button type="button" aria-pressed={shown === null} onClick={() => onShow(null)}>
        {text("Tất cả", "All")}
      </button>
      {kinds.map((kind) => (
        <button
          type="button"
          key={kind}
          aria-pressed={shown === kind}
          onClick={() => onShow(shown === kind ? null : kind)}
        >
          <MapGlyph glyph={KIND_GLYPHS[kind]} size={16} />
          {text(...CATEGORY_NAMES[kind])}
        </button>
      ))}
      {content.areas.length > 0 && (
        <button type="button" className="wiki-map-filter-areas" aria-pressed={areas} onClick={() => onAreas(!areas)}>
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M4 7 9 4l6 3 5-3v13l-5 3-6-3-5 3ZM9 4v13M15 7v13" />
          </svg>
          {text("Tên khu vực", "Area names")}
        </button>
      )}
    </div>
  )
}
