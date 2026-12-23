import type { ReactNode } from "react"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { CATEGORY_NAMES, type Category, type MapContent } from "@aov/ui/lib/battle-map"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-board"
import { KINDS } from "./map-kinds"
import "./map-filter.css"

/** What the board shows: every place, one kind of them, or the lanes. */
export type Shown = Category | "ALL" | "LANES"

/**
 * What the board shows, as one row above it: every place, one kind in full over the faint rest, or the lanes with their
 * roles, and at the end the switch for the names of the areas. Each kind wears the icon the game gives it on the map,
 * so the row reads as the key to what is drawn below. A place or a mark of the match lights the board its own way.
 */
export function MapFilter({
  content,
  images,
  shown,
  onShow,
  areas,
  onAreas,
}: {
  content: MapContent
  images: Record<string, ModeImage>
  /** `null` while the board shows something else. */
  shown: Shown | null
  onShow: (shown: Shown) => void
  areas: boolean
  onAreas: (on: boolean) => void
}) {
  const text = useWikiText()
  const kinds = KINDS.flatMap((kind) => {
    const first = content.objects.find((object) => object.category === kind)
    return first ? [{ kind, first }] : []
  })
  const tab = (value: Shown, name: string, icon?: ReactNode) => (
    <button
      type="button"
      key={value}
      aria-pressed={shown === value}
      onClick={() => onShow(shown === value ? "ALL" : value)}
    >
      {icon}
      {name}
    </button>
  )
  return (
    <div className="wiki-map-filter">
      <div role="group" aria-label={text("Hiện trên bản đồ", "Shown on the map")}>
        {tab("ALL", text("Tất cả", "All"))}
        {kinds.map(({ kind, first }) =>
          tab(kind, text(...CATEGORY_NAMES[kind]), <ObjectIcon object={first} images={images} size={22} />),
        )}
        {content.lanes.length > 0 && tab("LANES", text("Đường", "Lanes"), <HeroLaneIcon lane="MID" size={20} />)}
      </div>
      {content.areas.length > 0 && (
        <button type="button" role="switch" aria-checked={areas} onClick={() => onAreas(!areas)}>
          {text("Tên khu vực", "Area names")}
          <i />
        </button>
      )}
    </div>
  )
}
