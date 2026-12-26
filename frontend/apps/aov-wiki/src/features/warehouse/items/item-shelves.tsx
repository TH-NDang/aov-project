import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react"
import { bringContentTop } from "@aov/ui/lib/content-top"
import { ITEM_STAT_FILTERS } from "@aov/ui/lib/item-description"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseText, type WarehouseEntry, type WarehouseGroup } from "../../../lib/warehouse-types"
import type { ItemCatalogView, WarehouseItem } from "../use-item-catalog"
import { removedWhen } from "../warehouse-removed"
import { groupWay, neighbourGroup, swipeStep, type GroupWay } from "./item-group-turn"
import type { ShelfKey } from "./item-shelves-model"
import { ItemStatFilter } from "./item-stat-filter"
import { ItemRow } from "./item-row"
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

/** One shelf: its name, how many items stand on it, what it runs by, and the items in columns. */
function Shelf({
  name,
  items,
  order,
  children,
}: {
  name: string
  items: readonly WarehouseItem[]
  order?: string | false
  children: (item: WarehouseItem) => ReactNode
}) {
  return (
    <section className="wiki-item-shelf">
      <h3>
        {name}
        <small>{items.length}</small>
        {order && <small className="wiki-item-shelf-order">{order}</small>}
      </h3>
      <ul>
        {items.map((item) => (
          <li key={item.id}>{children(item)}</li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The items of one shop group on three shelves, the finished ones on top, under the stats to filter them on; the
 * items the game has removed from the group come last. Another group runs in from the side its tab stands on; on a phone
 * a swipe across the shelves turns to the group beside it.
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
      <ItemStatFilter view={view} />
      <div key={view.category} className="wiki-item-shelves-run" data-way={turn.way ?? undefined}>
        {view.shelves.map(({ key, items }) => (
          <Shelf key={key} name={text(...SHELF_NAMES[key])} items={items} order={leading}>
            {(item) => (
              <ItemRow
                item={item}
                chosen={item.id === selectedId}
                given={view.given(item)}
                picked={view.stats}
                onSelect={onSelect}
              />
            )}
          </Shelf>
        ))}
        {view.gone.length > 0 && (
          <Shelf name={text("Trang bị cũ", "Removed items")} items={view.gone}>
            {(item) => (
              <ItemRow
                item={item}
                chosen={item.id === selectedId}
                given={view.given(item)}
                picked={view.stats}
                gone={removedWhen(item, locale)}
                onSelect={onSelect}
              />
            )}
          </Shelf>
        )}
        {!view.shelves.length && !view.gone.length && (
          <p className="wiki-item-shelves-none" role="status">
            {text("Không có món nào khớp.", "No item matches.")}
          </p>
        )}
      </div>
    </div>
  )
}
