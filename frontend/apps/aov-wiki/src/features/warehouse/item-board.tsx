import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react"
import { ItemShopGraph } from "@aov/ui/components/warehouse/item-shop-graph"
import { ItemIcon } from "@aov/ui/components/warehouse/item-shop/graph-card"
import { cardChangeKinds } from "@aov/ui/components/warehouse/warehouse-view"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { ChangeKindMark } from "../../components/change-tag"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import {
  warehouseName,
  warehouseText,
  type PublishedWarehouseRecord,
  type WarehouseEntry,
  type WarehouseGroup,
} from "../../lib/warehouse-types"
import { ItemRoleFolder } from "./item-role-folder"
import { ItemFace } from "./items/item-face"
import { ItemGiven } from "./items/item-given"
import { useBoardStart, useBoardTurn, useKeptBoards } from "./use-board-turn"
import type { ItemCatalogView, WarehouseItem } from "./use-item-catalog"
import { warehouseViewGroups } from "./warehouse-view"
import "./item-board.css"

interface BoardProps {
  entries: readonly PublishedWarehouseRecord[]
  groups: WarehouseGroup[]
  view: ItemCatalogView
  selectedId: string | null
  onSelect: (entry: WarehouseEntry, button?: HTMLElement) => void
  /** Puts the open item away; left out where one always stands open beside the board. */
  onClear?: () => void
  onGroupChange: (group: string) => void
}

/**
 * One group's three columns, with the recipe of the chosen item drawn across them. Drawn again only when what it shows
 * changes: a board that a finger brings in, or that becomes the one being read, is there already.
 */
const GroupBoard = memo(function GroupBoard({
  items,
  groups,
  group,
  visible,
  given,
  stats,
  selectedId,
  onOpen,
  onGroupChange,
}: {
  items: WarehouseItem[]
  group: string
  /** Opens an item; null puts the open one away. */
  onOpen: (id: string | null) => void
} & Pick<ItemCatalogView, "visible" | "given" | "stats"> &
  Pick<BoardProps, "groups" | "selectedId" | "onGroupChange">) {
  const { locale } = useWikiContext()
  // The shop's three columns, as a player reads them: what an item starts from, what it passes through, what it ends as.
  const columns = [
    wikiText(locale, "Cơ bản", "Basic"),
    wikiText(locale, "Nâng cấp", "Upgraded"),
    wikiText(locale, "Hoàn chỉnh", "Finished"),
  ]
  return (
    <ItemShopGraph
      items={items}
      categories={warehouseViewGroups(groups)}
      locale={locale}
      category={group}
      selectedId={selectedId && items.some((item) => item.id === selectedId) ? selectedId : null}
      onFocus={onOpen}
      matches={visible.length < items.length ? new Set(visible.map((item) => item.id)) : null}
      onSelect={onOpen}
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
            <ItemGiven given={given(item.id)} picked={stats} />
          </ItemFace>
        )
      }}
    />
  )
})

/** Not the board being read: one on its way out, one a finger brings in from the side, or one kept ready for that. */
type Passing = "leaving" | "beside" | "kept"

/** The place of one group's board. */
function BoardFace({ passing, children }: { passing: Passing | null; children: ReactNode }) {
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
  return (
    <div
      ref={face}
      className="wiki-item-board-face"
      data-leaving={passing === "leaving" || undefined}
      data-beside={passing === "beside" || undefined}
      data-kept={passing === "kept" || undefined}
      inert={!!passing}
    >
      {children}
    </div>
  )
}

/**
 * The game's shop, one group at a time. Another group runs in from the side its tab stands on while the one before it
 * runs out the other way, column after column. On a phone a finger carries the board aside, the group beside with it.
 */
export function ItemBoard(props: BoardProps) {
  const { entries, groups, view, selectedId } = props
  const { locale } = useWikiContext()
  const items = useMemo(() => entries.filter((entry): entry is WarehouseItem => entry.kind === "items"), [entries])
  // What the page does with a press is new each time the page is drawn; the boards are handed one way to it that lasts,
  // so they are not drawn again with it.
  const page = useRef(props)
  useEffect(() => {
    page.current = props
  })
  const open = useCallback(
    (id: string | null) => {
      const entry = id ? items.find((item) => item.id === id) : undefined
      const button = document.activeElement
      if (entry) page.current.onSelect(entry, button instanceof HTMLElement ? button : undefined)
      else page.current.onClear?.()
    },
    [items],
  )
  const choose = useCallback((group: string) => page.current.onGroupChange(group), [])

  const touch = usePageLayout() === "compact"
  const { root, turn, swipe, handlers } = useBoardTurn({ group: view.category, groups, touch, onGroup: choose })
  useBoardStart(root, turn.group)
  const kept = useKeptBoards(turn.group, groups, touch)
  const faces = new Map<string, Passing | null>(kept.map((group) => [group, "kept"]))
  const beside = swipe ? swipe.beside : turn.leaving
  if (beside) faces.set(beside, swipe ? "beside" : "leaving")
  faces.set(turn.group, null)
  // The boards out of sight follow a filter after the one being read, so a press on it answers at once.
  const visible = useDeferredValue(view.visible)
  const stats = useDeferredValue(view.stats)

  const hint = wikiText(
    locale,
    "Chạm một món để xem, vuốt ngang để đổi nhóm.",
    "Tap an item to read it, swipe to change group.",
  )
  const board = groups.find((group) => group.code === view.category)
  return (
    <div
      ref={root}
      className="wiki-item-board"
      data-warehouse-density="compact"
      data-way={turn.way ?? undefined}
      data-swiping={swipe ? "" : undefined}
      style={{ "--board-hint": JSON.stringify(hint) } as CSSProperties}
      {...handlers}
    >
      {/* The board's columns and branches carry headings of their own; this one names the board above them. */}
      <h2 className="sr-only">
        {(board && warehouseText(board.translations, locale)?.name) || wikiText(locale, "Trang bị", "Items")}
      </h2>
      {/* A group starts from its own branches: its board keeps the chosen branch in its own state. */}
      {[...faces].map(([group, passing]) => (
        <BoardFace key={group} passing={passing}>
          <GroupBoard
            items={items}
            groups={groups}
            group={group}
            visible={passing ? visible : view.visible}
            given={view.given}
            stats={passing ? stats : view.stats}
            selectedId={passing ? null : selectedId}
            onOpen={open}
            onGroupChange={choose}
          />
        </BoardFace>
      ))}
    </div>
  )
}
