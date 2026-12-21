import { useState, type ReactNode } from "react"
import { ItemCategoryArtwork } from "@aov/ui/components/item-category-icons"
import { ITEM_STAT_FILTERS, type ItemStatFilterDefinition } from "@aov/ui/lib/item-description"
import { itemMatchesCategory } from "@aov/ui/lib/item-layout"
import {
  usePinnedFilterBar,
  WikiFilterBar,
  WikiFilterChoices,
  WikiFilterClear,
  WikiFilterField,
  WikiFilterSheet,
} from "../../components/wiki-filter-bar"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { warehouseText, type WarehouseGroup } from "../../lib/warehouse-types"
import { ARCANA_COLORS, type ArcanaColor, type ItemCatalogView, type ItemSort } from "./use-item-catalog"
import { ArcanaColorArt, arcanaColorName } from "./warehouse-parts"
import { StatBadge, type StatFilterState } from "./warehouse-stat-filter"

/** The words of the item tools: the orders of the list and how many items a count is. */
export function useItemLabels() {
  const text = useWikiText()
  const sorts: [ItemSort, string][] = [
    ["tier", text("Theo cấp", "By tier")],
    ["price-desc", text("Giá cao trước", "Highest price")],
    ["price-asc", text("Giá thấp trước", "Lowest price")],
    ["name", text("Tên A–Z", "Name A–Z")],
  ]
  return { text, sorts, items: (count: number) => `${count} ${text("món", count === 1 ? "item" : "items")}` }
}

/** The stats some item of the view has, or that are chosen. */
export function itemStatOptions(view: ItemCatalogView) {
  return ITEM_STAT_FILTERS.filter((filter) => view.counts[filter.key] || view.stats.includes(filter.key))
}

function toggled(values: readonly string[], value: string) {
  return values.includes(value) ? values.filter((current) => current !== value) : [...values, value]
}

type Sheet = "group" | "stats" | "sort" | "view"

/** The field of the stats: the first chosen stat's badge, its name when it is the only one, and how many there are. */
function statsField(view: StatFilterState, options: readonly ItemStatFilterDefinition[], name: string) {
  const chosen = options.filter((filter) => view.stats.includes(filter.key))
  return {
    mark: chosen[0] ? <StatBadge filter={chosen[0]} size={18} /> : <WikiIcon name="stats" size={16} />,
    chosen: chosen.length > 0,
    count: chosen.length,
    only: chosen.length === 1 ? chosen[0] : undefined,
    name,
  }
}

/** Every stat as a tile that turns on and off, with how many entries it would leave. */
function StatTiles({ view, options }: { view: StatFilterState; options: readonly ItemStatFilterDefinition[] }) {
  const text = useWikiText()
  return (
    <div className="wiki-warehouse-sheet-tiles" role="group" aria-label={text("Chỉ số", "Stats")}>
      {options.map((filter) => (
        <button
          key={filter.key}
          type="button"
          className="wiki-warehouse-sheet-choice"
          aria-pressed={view.stats.includes(filter.key)}
          onClick={() => view.setStats(toggled(view.stats, filter.key))}
        >
          <StatBadge filter={filter} size={26} />
          {text(filter.vi, filter.en)}
          <small>{view.counts[filter.key] ?? 0}</small>
        </button>
      ))}
    </div>
  )
}

/** A shop group's own picture, or the drawn one while it has none. */
function GroupArt({ group }: { group: WarehouseGroup }) {
  const icon = group.icon?.currentVersion?.url
  return icon ? (
    <WikiImage className="wiki-warehouse-chip-art" src={icon} alt="" width="20" height="20" />
  ) : (
    <ItemCategoryArtwork code={group.code} size={20} />
  )
}

/**
 * The item catalog's filters on a phone, as the Wiki's filter bar pinned under the header: the shop group, the stats,
 * the order of the list and the view (board or list), each opening its own sheet, and a way back to every item.
 */
export function ItemFilterBar({
  view,
  groups,
  group,
  onFilters,
  loading,
}: {
  view: ItemCatalogView
  groups: readonly WarehouseGroup[]
  group: string
  onFilters: (changes: Record<string, string | null>) => void
  loading: boolean
}) {
  const { locale } = useWikiContext()
  const { text, sorts, items } = useItemLabels()
  const [open, setOpen] = useState<Sheet | null>(null)
  const pinned = usePinnedFilterBar(true)
  const close = (next: boolean) => !next && setOpen(null)
  const stats = itemStatOptions(view)
  // Until the shop groups arrive the items can only be a list; the bar already shows the view that will follow.
  const listing = (loading ? view.preferred : view.layout) === "list"
  const board = view.layout === "shop"
  const active = board ? view.category : group
  const chosenGroup = groups.find((entry) => entry.code === active)
  const groupName = (entry: WarehouseGroup) => warehouseText(entry.translations, locale)?.name || entry.code
  const allName = text("Tất cả", "All")
  const statsName = text("Chỉ số", "Stats")
  const stat = statsField(view, stats, statsName)
  const narrowed = (!board && !!group) || view.stats.length > 0
  const sortName = sorts.find(([value]) => value === view.sort)?.[1] ?? sorts[0]![1]
  const field = (
    sheet: Sheet,
    props: { mark: ReactNode; name: string; chosen?: boolean; count?: number; markOnly?: boolean },
  ) => <WikiFilterField {...props} aria-expanded={open === sheet} onClick={() => setOpen(sheet)} />
  return (
    <>
      <WikiFilterBar ref={pinned.bar} label={text("Lọc trang bị", "Filter equipment")}>
        {groups.length > 0 &&
          field("group", {
            mark: chosenGroup ? <GroupArt group={chosenGroup} /> : <WikiIcon name="all" size={16} />,
            name: chosenGroup ? groupName(chosenGroup) : text("Nhóm", "Category"),
            chosen: !board && !!group,
          })}
        {stats.length > 0 &&
          field("stats", { ...stat, name: stat.only ? text(stat.only.vi, stat.only.en) : statsName })}
        {listing && field("sort", { mark: <WikiIcon name="sort" size={16} />, name: sortName })}
        {(groups.length > 0 || loading) &&
          field("view", {
            mark: <WikiIcon name={listing ? "rows" : "board"} size={16} />,
            name: listing ? text("Danh sách", "List") : text("Sơ đồ", "Board"),
            markOnly: true,
          })}
        {narrowed && (
          <WikiFilterClear
            onClick={() => {
              view.setStats([])
              if (!board) onFilters({ group: null })
            }}
          />
        )}
      </WikiFilterBar>
      <WikiFilterSheet open={open === "group"} onOpenChange={close} title={text("Nhóm trang bị", "Equipment category")}>
        <WikiFilterChoices
          label={text("Nhóm trang bị", "Equipment category")}
          options={[
            ...(board ? [] : [{ value: "", label: allName, mark: <WikiIcon name="all" size={20} /> }]),
            ...groups.map((entry) => ({
              value: entry.code,
              label: groupName(entry),
              mark: <GroupArt group={entry} />,
              hint: loading
                ? undefined
                : items(view.visible.filter((item) => itemMatchesCategory(item, entry.code)).length),
            })),
          ]}
          value={active || ""}
          onChoose={(code) => {
            if (code !== active) onFilters({ group: code || null })
            setOpen(null)
          }}
        />
      </WikiFilterSheet>
      <WikiFilterSheet
        open={open === "stats"}
        onOpenChange={close}
        title={statsName}
        onClear={() => view.setStats([])}
        canClear={view.stats.length > 0}
        show={text(`Xem ${items(view.listed.length)}`, `Show ${items(view.listed.length)}`)}
      >
        <StatTiles view={view} options={stats} />
      </WikiFilterSheet>
      <WikiFilterSheet open={open === "sort"} onOpenChange={close} title={text("Sắp xếp", "Sort")}>
        <WikiFilterChoices
          label={text("Sắp xếp", "Sort")}
          options={sorts.map(([value, label]) => ({ value, label }))}
          value={view.sort}
          onChoose={(value) => {
            view.setSort(value)
            setOpen(null)
          }}
        />
      </WikiFilterSheet>
      <WikiFilterSheet open={open === "view"} onOpenChange={close} title={text("Kiểu xem", "View")}>
        <WikiFilterChoices
          label={text("Kiểu xem", "View")}
          options={[
            { value: "shop", label: text("Sơ đồ", "Board"), mark: <WikiIcon name="board" size={20} /> },
            { value: "list", label: text("Danh sách", "List"), mark: <WikiIcon name="rows" size={20} /> },
          ]}
          value={listing ? "list" : "shop"}
          onChoose={(layout) => {
            view.setLayout(layout)
            setOpen(null)
          }}
        />
      </WikiFilterSheet>
    </>
  )
}

/**
 * The arcana filters on a phone, as the Wiki's filter bar pinned under the header: the color and the stats, each
 * opening its own sheet, and a way back to every arcana.
 */
export function ArcanaFilterBar({
  color: value,
  stats,
  options,
  shown,
  onColor,
}: {
  /** The color in the address, if any. */
  color: string
  stats: StatFilterState
  options: readonly ItemStatFilterDefinition[]
  /** How many arcana the filters leave. */
  shown: number
  onColor: (color: ArcanaColor | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [open, setOpen] = useState<"color" | "stats" | null>(null)
  const pinned = usePinnedFilterBar(true)
  const close = (next: boolean) => !next && setOpen(null)
  const color = ARCANA_COLORS.find((entry) => entry === value)
  const statsName = text("Chỉ số", "Stats")
  const stat = statsField(stats, options, statsName)
  return (
    <>
      <WikiFilterBar ref={pinned.bar} label={text("Lọc ngọc", "Filter arcana")}>
        <WikiFilterField
          mark={color ? <ArcanaColorArt color={color} /> : <WikiIcon name="all" size={16} />}
          name={color ? arcanaColorName(color, locale) : text("Mọi màu", "All colors")}
          chosen={!!color}
          aria-expanded={open === "color"}
          onClick={() => setOpen("color")}
        />
        {options.length > 0 && (
          <WikiFilterField
            {...stat}
            name={stat.only ? text(stat.only.vi, stat.only.en) : statsName}
            aria-expanded={open === "stats"}
            onClick={() => setOpen("stats")}
          />
        )}
        {(!!color || stats.stats.length > 0) && (
          <WikiFilterClear
            onClick={() => {
              stats.setStats([])
              onColor(null)
            }}
          />
        )}
      </WikiFilterBar>
      <WikiFilterSheet open={open === "color"} onOpenChange={close} title={text("Màu ngọc", "Arcana color")}>
        <WikiFilterChoices
          label={text("Màu ngọc", "Arcana color")}
          options={[
            { value: "", label: text("Mọi màu", "All colors"), mark: <WikiIcon name="all" size={20} /> },
            ...ARCANA_COLORS.map((entry) => ({
              value: entry,
              label: arcanaColorName(entry, locale),
              mark: <ArcanaColorArt color={entry} />,
            })),
          ]}
          value={color ?? ""}
          onChoose={(chosen) => {
            onColor(chosen || null)
            setOpen(null)
          }}
        />
      </WikiFilterSheet>
      <WikiFilterSheet
        open={open === "stats"}
        onOpenChange={close}
        title={statsName}
        onClear={() => stats.setStats([])}
        canClear={stats.stats.length > 0}
        show={text(`Xem ${shown} ngọc`, `Show ${shown} arcana`)}
      >
        <StatTiles view={stats} options={options} />
      </WikiFilterSheet>
    </>
  )
}
