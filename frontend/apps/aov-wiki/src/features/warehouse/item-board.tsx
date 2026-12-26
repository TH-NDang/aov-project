import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from "react"
import { ItemShopGraph } from "@aov/ui/components/warehouse/item-shop-graph"
import { ItemIcon } from "@aov/ui/components/warehouse/item-shop/graph-card"
import { cardChangeKinds } from "@aov/ui/components/warehouse/warehouse-view"
import { bringContentTop } from "@aov/ui/lib/content-top"
import { ChangeKindMark } from "../../components/change-tag"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import { warehouseName, warehouseText, type WarehouseEntry, type WarehouseGroup } from "../../lib/warehouse-types"
import { boardWay, neighbourGroup, swipeStep, type BoardWay } from "./item-board-turn"
import { ItemRoleFolder } from "./item-role-folder"
import { ItemFace } from "./items/item-face"
import { ItemGiven } from "./items/item-given"
import type { ItemCatalogView, WarehouseItem } from "./use-item-catalog"
import { warehouseViewGroups } from "./warehouse-view"
import "./item-board.css"

interface BoardProps {
  items: WarehouseItem[]
  groups: WarehouseGroup[]
  view: ItemCatalogView
  selectedId: string | null
  onSelect: (entry: WarehouseEntry, button?: HTMLElement) => void
  /** Puts the open item away; left out where one always stands open beside the board. */
  onClear?: () => void
  onGroupChange: (group: string) => void
}

/** A turn of the board from one group to another: which one it leaves and the way it runs, until both have come to rest. */
interface Turn {
  group: string
  leaving: string | null
  way: BoardWay | null
}

/** The boards on screen: the group's own and, while the board turns to it, the one before it on its way out. */
function useBoardTurn(group: string, groups: readonly WarehouseGroup[]) {
  const root = useRef<HTMLDivElement>(null)
  const [turn, setTurn] = useState<Turn>({ group, leaving: null, way: null })
  if (turn.group !== group) {
    const way = boardWay(groups, turn.group, group)
    setTurn({ group, leaving: way && turn.group, way })
  }
  // The turn is over once every column has stopped; a reader who asked for less motion has none to wait for.
  useLayoutEffect(() => {
    if (!turn.way || !root.current) return
    let current = true
    const columns = [...root.current.querySelectorAll("[data-shop-column]")]
    void Promise.allSettled(columns.flatMap((column) => column.getAnimations()).map((run) => run.finished)).then(() => {
      if (current) setTurn({ group, leaving: null, way: null })
    })
    return () => {
      current = false
    }
  }, [group, turn.way, turn.leaving])
  return { root, turn }
}

/**
 * Another group's board starts from its first row. On a phone a board whose start still shows under the pinned bar stays
 * where it is: moving it would call the header back and slide the tabs away from under the finger.
 */
function useBoardStart(root: RefObject<HTMLElement | null>, group: string) {
  const shown = useRef(group)
  useLayoutEffect(() => {
    if (shown.current === group) return
    shown.current = group
    const board = root.current
    if (!board) return
    const bar = board.closest(".wiki-warehouse-page")?.querySelector(".wiki-filter-bar")
    if (bar && board.getBoundingClientRect().top >= bar.getBoundingClientRect().bottom) return
    bringContentTop(board)
  }, [root, group])
}

/** One group's board: its three columns with the recipe of the chosen item drawn across them. */
function BoardFace({
  items,
  groups,
  view,
  group,
  leaving,
  selectedId,
  onSelect,
  onClear,
  onGroupChange,
}: BoardProps & {
  group: string
  leaving: boolean
}) {
  const { locale } = useWikiContext()
  const face = useRef<HTMLDivElement>(null)
  // The branch choice, in a group that has branches, sits at the end of the board's first line; the hint, or the legend
  // once an item is chosen, keeps clear of however much room it takes.
  useEffect(() => {
    const end = face.current?.querySelector(":scope > section > div:first-child")
    if (!end) return
    const room = () =>
      face.current?.style.setProperty("--board-line-end", `${Math.ceil(end.getBoundingClientRect().width) + 16}px`)
    room()
    const observer = new ResizeObserver(room)
    observer.observe(end)
    return () => observer.disconnect()
  }, [])
  // The shop's three columns, as a player reads them: what an item starts from, what it passes through, what it ends as.
  const columns = [
    wikiText(locale, "Cơ bản", "Basic"),
    wikiText(locale, "Nâng cấp", "Upgraded"),
    wikiText(locale, "Hoàn chỉnh", "Finished"),
  ]
  const open = (id: string | null) => {
    const entry = id ? items.find((item) => item.id === id) : undefined
    if (entry) onSelect(entry, document.activeElement instanceof HTMLElement ? document.activeElement : undefined)
    else onClear?.()
  }
  return (
    <div ref={face} className="wiki-item-board-face" data-leaving={leaving || undefined} inert={leaving}>
      <ItemShopGraph
        items={items}
        categories={warehouseViewGroups(groups)}
        locale={locale}
        category={group}
        selectedId={!leaving && selectedId && items.some((item) => item.id === selectedId) ? selectedId : null}
        onFocus={open}
        matches={view.visible.length < items.length ? new Set(view.visible.map((item) => item.id)) : null}
        onSelect={open}
        onCategory={onGroupChange}
        editable={false}
        showOpenButton={false}
        columnLabels={columns}
        renderVariants={(cell) => <ItemRoleFolder {...cell} />}
        renderFace={(item) => {
          const [change] = cardChangeKinds(item.changeKinds)
          return (
            <ItemFace
              picture={<ItemIcon item={item} />}
              mark={change && <ChangeKindMark kind={change} size={16} />}
              price={item.content.price}
              name={warehouseName(item, locale)}
              summary={warehouseText(item.content.translations, locale)?.summary?.trim()}
            >
              <ItemGiven given={view.given(item.id)} picked={view.stats} />
            </ItemFace>
          )
        }}
      />
    </div>
  )
}

/**
 * The game's shop, one group at a time. Another group runs in from the side its tab stands on while the one before it
 * runs out the other way, column after column. On a phone a swipe across the board turns it to the next group too.
 */
export function ItemBoard(props: BoardProps) {
  const { groups, view, onGroupChange } = props
  const { locale } = useWikiContext()
  const { root, turn } = useBoardTurn(view.category, groups)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  useBoardStart(root, view.category)
  const hint = wikiText(
    locale,
    "Chọn một trang bị để xem chi tiết và đường ghép.",
    "Pick an item to read it and see its recipe lines.",
  )
  const board = groups.find((group) => group.code === view.category)

  function endSwipe(event: PointerEvent) {
    const start = swipe.current
    swipe.current = null
    const step = start && swipeStep(event.clientX - start.x, event.clientY - start.y)
    const next = step && neighbourGroup(groups, view.category, step)
    if (next) onGroupChange(next)
  }
  const faces = turn.leaving ? [turn.leaving, view.category] : [view.category]
  return (
    <div
      ref={root}
      className="wiki-item-board"
      data-warehouse-density="compact"
      data-way={turn.way ?? undefined}
      style={{ "--board-hint": JSON.stringify(hint) } as CSSProperties}
      onPointerDown={(event) => {
        swipe.current = event.pointerType === "mouse" ? null : { x: event.clientX, y: event.clientY }
      }}
      onPointerCancel={() => {
        swipe.current = null
      }}
      onPointerUp={endSwipe}
    >
      {/* The board's columns and branches carry headings of their own; this one names the board above them. */}
      <h2 className="sr-only">
        {(board && warehouseText(board.translations, locale)?.name) || wikiText(locale, "Trang bị", "Items")}
      </h2>
      {/* A group starts from its own branches: its board keeps the chosen branch in its own state. */}
      {faces.map((group) => (
        <BoardFace key={group} {...props} group={group} leaving={group !== view.category} />
      ))}
    </div>
  )
}
