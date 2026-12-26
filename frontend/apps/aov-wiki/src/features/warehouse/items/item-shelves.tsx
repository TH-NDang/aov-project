import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import { bringContentTop } from "@aov/ui/lib/content-top"
import { ITEM_STAT_FILTERS } from "@aov/ui/lib/item-description"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseText, type WarehouseEntry, type WarehouseGroup } from "../../../lib/warehouse-types"
import type { ItemCatalogView } from "../use-item-catalog"
import { groupWay, neighbourGroup, swipeStep, type GroupWay } from "./item-group-turn"
import type { ShelfKey } from "./item-shelves-model"
import { ItemTile } from "./item-tile"
import "./item-shelves.css"

const SHELF_NAMES: Record<ShelfKey, [string, string]> = {
  finished: ["Hoàn chỉnh", "Finished"],
  upgraded: ["Nâng cấp", "Upgraded"],
  basic: ["Cơ bản", "Basic"],
}

/** Another group starts from its first row; one whose start still shows under the pinned bar stays where it is. */
function useShelvesStart(group: string) {
  const root = useRef<HTMLDivElement>(null)
  const shown = useRef(group)
  useLayoutEffect(() => {
    if (shown.current === group) return
    shown.current = group
    const shelves = root.current
    if (!shelves) return
    const bar = shelves.closest(".wiki-warehouse-page")?.querySelector(".wiki-filter-bar")
    if (bar && shelves.getBoundingClientRect().top >= bar.getBoundingClientRect().bottom) return
    bringContentTop(shelves)
  }, [group])
  return root
}

/**
 * The items of one shop group on three shelves, the finished ones on top. Another group runs in from the side its tab
 * stands on; on a phone a swipe across the shelves turns to the group beside it.
 */
export function ItemShelves({
  view,
  groups,
  selectedId,
  onSelect,
  onGroupChange,
}: {
  view: ItemCatalogView
  groups: readonly WarehouseGroup[]
  selectedId: string | null
  onSelect: (entry: WarehouseEntry, element?: HTMLElement) => void
  onGroupChange: (group: string) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const root = useShelvesStart(view.category)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const [turn, setTurn] = useState<{ group: string; way: GroupWay | null }>({ group: view.category, way: null })
  if (turn.group !== view.category) setTurn({ group: view.category, way: groupWay(groups, turn.group, view.category) })
  const group = groups.find(({ code }) => code === view.category)

  // The stat the shelves run by, said where the reader looks: on a phone its mark in the filters carries no name.
  const first = ITEM_STAT_FILTERS.find(({ key }) => key === view.stats[0])
  const stat = first && text(first.vi, first.en)
  const leading = stat && text(`${stat} nhiều nhất trước`, `Most ${stat} first`)

  function endSwipe(event: PointerEvent) {
    const start = swipe.current
    swipe.current = null
    const step = start && swipeStep(event.clientX - start.x, event.clientY - start.y)
    const next = step && neighbourGroup(groups, view.category, step)
    if (next) onGroupChange(next)
  }

  return (
    <div
      ref={root}
      className="wiki-item-shelves"
      onPointerDown={(event) => {
        swipe.current = event.pointerType === "mouse" ? null : { x: event.clientX, y: event.clientY }
      }}
      onPointerCancel={() => {
        swipe.current = null
      }}
      onPointerUp={endSwipe}
    >
      <h2 className="sr-only">
        {(group && warehouseText(group.translations, locale)?.name) || text("Trang bị", "Items")}
      </h2>
      <div key={view.category} className="wiki-item-shelves-run" data-way={turn.way ?? undefined}>
        {view.shelves.map(({ key, items }, index) => (
          <section key={key} className="wiki-item-shelf" style={{ "--shelf": index } as CSSProperties}>
            <h3>
              {text(...SHELF_NAMES[key])}
              <small>{items.length}</small>
              {leading && <small className="wiki-item-shelf-order">{leading}</small>}
            </h3>
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <ItemTile
                    item={item}
                    chosen={item.id === selectedId}
                    told={view.stats.flatMap(
                      (stat) => view.given(item).find(({ filter }) => filter.key === stat) ?? [],
                    )}
                    onSelect={onSelect}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!view.shelves.length && (
          <p className="wiki-item-shelves-none" role="status">
            {text("Không có món nào khớp.", "No item matches.")}
          </p>
        )}
      </div>
    </div>
  )
}
