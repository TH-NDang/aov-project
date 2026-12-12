import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { ItemStatChips } from "@aov/ui/components/warehouse/item-facts"
import { ItemPrice } from "@aov/ui/components/warehouse/item-price"
import { ItemShopGraph } from "@aov/ui/components/warehouse/item-shop-graph"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import type { ItemCatalogView, WarehouseItem } from "./use-item-catalog"
import { ArcanaCatalog } from "./warehouse-arcana"
import { ItemTools } from "./warehouse-controls"
import { WarehouseArtwork } from "./warehouse-artwork"
import { EnchantmentCatalog } from "./warehouse-enchantments"
import { warehouseItemLayout } from "@aov/ui/lib/item-layout"
import { EmptyGroup, GroupHeading, romanTier } from "./warehouse-parts"
import { SpellCatalog } from "./warehouse-spells"
import { TierJumps, tierSectionId } from "./warehouse-tier-jumps"
import {
  type PublishedWarehouseRecord,
  type WarehouseEntry,
  type WarehouseGroup,
  type WarehouseKind,
  warehouseText,
} from "../../lib/warehouse-types"
import { warehouseViewGroups } from "./warehouse-view"
import { WarehouseEntryLink } from "./warehouse-entry-link"
import "./warehouse-catalogs.css"

interface CatalogProps {
  kind: WarehouseKind
  entries: PublishedWarehouseRecord[]
  groups: WarehouseGroup[]
  group: string
  params: URLSearchParams
  selectedId: string | null
  onSelect: (entry: WarehouseEntry, button?: HTMLElement) => void
  onClear: () => void
  onGroupChange: (group: string) => void
  /** Changes values kept in the address, such as the arcana filters. */
  onFilters: (changes: Record<string, string | null>) => void
  itemView: ItemCatalogView
}

function ItemRow({
  entry,
  view,
  selected,
  onOpen,
}: {
  entry: WarehouseItem
  view: ItemCatalogView
  selected: boolean
  onOpen: (entry: WarehouseEntry, element: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const text = warehouseText(entry.content.translations, locale)
  const name = text?.name || entry.code
  return (
    <WarehouseEntryLink
      kind="items"
      entry={entry}
      selected={selected}
      onOpen={onOpen}
      className="wiki-item-row"
      data-tier={entry.content.tier ?? undefined}
      aria-label={wikiText(locale, `Xem ${name}`, `View ${name}`)}
    >
      <WarehouseArtwork entry={entry} kind="items" />
      <span className="wiki-item-row-main">
        <strong>{name}</strong>
        {text?.summary && <small>{text.summary}</small>}
        <ItemStatChips stats={view.statsOf(entry)} />
      </span>
      <span className="wiki-item-row-price">
        <ItemPrice amount={entry.content.price} />
      </span>
    </WarehouseEntryLink>
  )
}

/** Rows the list adds at a time: whole lines whether two or three rows stand abreast. */
const ITEM_BATCH = 36

/**
 * Every item as a row that can be sorted; sorted by tier, the tiers become groups. The rows come in as the reader
 * scrolls, and the open item is always among them.
 */
function ItemList({
  view,
  scope,
  selectedId,
  onSelect,
  tools,
}: Pick<CatalogProps, "selectedId" | "onSelect"> & { view: ItemCatalogView; scope: string; tools?: ReactNode }) {
  const { locale } = useWikiContext()
  const opened = view.listed.findIndex((entry) => entry.id === selectedId)
  // Rows shown for an open item stay once it closes, so the row it was opened from is still there to take focus back.
  const [reach, setReach] = useState({ scope, rows: 0 })
  const kept = reach.scope === scope ? reach.rows : 0
  if (opened + 1 > kept) setReach({ scope, rows: opened + 1 })
  const revealed = useRevealedRows(view.listed, scope, ITEM_BATCH, Math.max(opened + 1, kept))
  const byTier = view.sort === "tier"
  const totals = new Map(byTier ? warehouseItemLayout(view.listed, "").map((s) => [s.key, s.entries.length]) : [])
  const sections = byTier ? warehouseItemLayout(revealed.rows, "").reverse() : null
  // Every tier of the whole list, not only the rows revealed so far, so a jump can reach one further down.
  const tiers = byTier ? warehouseItemLayout(view.listed, "").reverse() : []
  const [jumping, setJumping] = useState<string | null>(null)
  function jump(key: string) {
    const tier = tiers.find((section) => section.key === key)
    const first = tier ? view.listed.indexOf(tier.entries[0]) : -1
    if (first >= 0 && first + ITEM_BATCH > kept) setReach({ scope, rows: first + ITEM_BATCH })
    setJumping(key)
  }
  // Once the tier is in the list, the page scrolls to its heading.
  useEffect(() => {
    if (!jumping) return
    const section = document.getElementById(tierSectionId(jumping))
    if (!section) return
    section.scrollIntoView({ behavior: "smooth", block: "start" })
    setJumping(null)
  }, [jumping, revealed.rows.length])
  const more = (
    <InfiniteScroll query={revealed.loader} label={wikiText(locale, "Đang tải thêm trang bị", "Loading more items")} />
  )
  const rows = (entries: WarehouseItem[]) => (
    <div className="wiki-item-rows">
      {entries.map((entry) => (
        <ItemRow key={entry.id} entry={entry} view={view} selected={selectedId === entry.id} onOpen={onSelect} />
      ))}
    </div>
  )
  // On a wide screen the list starts with the line the board starts with: what to do on the left, the tools on the
  // right, so switching between the two leaves the tools where they were.
  const line = tools && (
    <div className="wiki-item-list-line">
      <p>{wikiText(locale, "Chọn một trang bị để xem chi tiết.", "Pick an item to read it.")}</p>
      {tools}
    </div>
  )
  if (!view.listed.length)
    return (
      <>
        {line}
        <EmptyGroup />
      </>
    )
  if (!sections)
    return (
      <div className="wiki-item-tiers">
        {line}
        {rows(revealed.rows)}
        {more}
      </div>
    )
  return (
    <div className="wiki-item-tiers">
      {line}
      {sections.map((section) => {
        const title = section.value
          ? `${wikiText(locale, "Cấp", "Tier")} ${romanTier(section.value)}`
          : wikiText(locale, "Chưa phân cấp", "Tier not assigned")
        return (
          <section
            key={section.key}
            id={tierSectionId(section.key)}
            className="wiki-warehouse-section"
            data-tier={section.value ?? undefined}
            aria-label={title}
          >
            <GroupHeading title={title} count={totals.get(section.key) ?? section.entries.length} />
            {rows(section.entries)}
          </section>
        )
      })}
      {more}
      <TierJumps
        tiers={tiers.map((tier) => ({
          key: tier.key,
          label: tier.value ? romanTier(tier.value) : "?",
          count: tier.entries.length,
        }))}
        onJump={jump}
      />
    </div>
  )
}

/** The game's shop: one group at a time in three columns, with the recipe of the chosen item drawn across them. */
function ItemBoard({
  items,
  groups,
  view,
  selectedId,
  onSelect,
  onClear,
  onGroupChange,
  tools,
}: Pick<CatalogProps, "groups" | "selectedId" | "onSelect" | "onClear" | "onGroupChange"> & {
  items: WarehouseItem[]
  view: ItemCatalogView
  tools?: ReactNode
}) {
  const { locale } = useWikiContext()
  const root = useRef<HTMLDivElement>(null)
  const hasTools = !!tools
  // The tools and the branch choice sit at the end of the board's first line; the hint, or the legend once an item is
  // chosen, keeps clear of however much room they take.
  useEffect(() => {
    const end = root.current?.querySelector(":scope > section > div:first-child")
    if (!end) return
    const room = () =>
      root.current?.style.setProperty("--board-line-end", `${Math.ceil(end.getBoundingClientRect().width) + 16}px`)
    room()
    const observer = new ResizeObserver(room)
    observer.observe(end)
    return () => observer.disconnect()
  }, [view.category, hasTools])
  const hint = wikiText(
    locale,
    "Chọn một trang bị để xem chi tiết và đường ghép.",
    "Pick an item to read it and see its recipe lines.",
  )
  const board = groups.find((group) => group.code === view.category)
  // The shop's three columns, as a player reads them: what an item starts from, what it passes through, what it ends as.
  const columns = [
    wikiText(locale, "Cơ bản", "Basic"),
    wikiText(locale, "Nâng cấp", "Upgraded"),
    wikiText(locale, "Hoàn chỉnh", "Finished"),
  ]
  const open = (id: string | null) => {
    const entry = id ? items.find((item) => item.id === id) : undefined
    if (entry) onSelect(entry, document.activeElement instanceof HTMLElement ? document.activeElement : undefined)
    else onClear()
  }
  return (
    <div
      ref={root}
      className="wiki-item-board"
      data-warehouse-density="compact"
      data-tools={hasTools || undefined}
      style={{ "--board-hint": JSON.stringify(hint) } as CSSProperties}
    >
      {/* The board's columns and branches carry headings of their own; this one names the board above them. */}
      <h2 className="sr-only">
        {(board && warehouseText(board.translations, locale)?.name) || wikiText(locale, "Trang bị", "Items")}
      </h2>
      <ItemShopGraph
        // A new group starts from its own branches: the board keeps the chosen branch in its own state.
        key={view.category}
        items={items}
        categories={warehouseViewGroups(groups)}
        locale={locale}
        category={view.category}
        selectedId={selectedId && items.some((item) => item.id === selectedId) ? selectedId : null}
        onFocus={open}
        matches={view.visible.length < items.length ? new Set(view.visible.map((item) => item.id)) : null}
        onSelect={open}
        onCategory={onGroupChange}
        editable={false}
        showOpenButton={false}
        columnLabels={columns}
        toolbar={tools}
      />
    </div>
  )
}

export function WarehouseCatalog(props: CatalogProps) {
  const { kind, entries, group, groups, params, selectedId, onSelect, onClear, onGroupChange } = props
  const wide = usePageLayout() === "wide"
  // On a phone the item tools stay in the page's controls, before the groups.
  const tools = kind === "items" && wide && <ItemTools view={props.itemView} switchable={groups.length > 0} />
  if (kind === "spells")
    return <SpellCatalog entries={entries} params={params} selectedId={selectedId} onSelect={onSelect} />
  if (kind === "arcana")
    return (
      <ArcanaCatalog
        key={JSON.stringify([params.get("tier"), params.get("stats")])}
        entries={entries}
        group={group}
        params={params}
        selectedId={selectedId}
        onSelect={onSelect}
        onFilters={props.onFilters}
      />
    )
  if (kind === "enchantments")
    return (
      <EnchantmentCatalog entries={entries} groups={groups} group={group} selectedId={selectedId} onSelect={onSelect} />
    )
  if (props.itemView.layout === "list")
    // A new filter or order starts the list again from its first rows.
    return (
      <ItemList
        view={props.itemView}
        scope={params.toString()}
        selectedId={selectedId}
        onSelect={onSelect}
        tools={tools}
      />
    )
  return (
    <ItemBoard
      items={entries.filter((entry): entry is WarehouseItem => entry.kind === "items")}
      groups={groups}
      view={props.itemView}
      selectedId={selectedId}
      onSelect={onSelect}
      onClear={onClear}
      onGroupChange={onGroupChange}
      tools={tools}
    />
  )
}
