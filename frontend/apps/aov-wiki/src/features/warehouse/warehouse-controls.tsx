import type { CSSProperties } from "react"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import type { ReactNode } from "react"
import { ItemCategoryArtwork, itemCategoryTone } from "@aov/ui/components/item-category-icons"
import { PublicFilterSheet } from "@aov/ui/components/public-filter-sheet"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@aov/ui/components/public-select"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { ITEM_STAT_FILTERS } from "@aov/ui/lib/item-description"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { SlideRow } from "../../components/slide-row"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  ARCANA_COLORS,
  arcanaFilters,
  arcanaRows,
  arcanaStatCounts,
  type ItemCatalogView,
  type ItemSort,
} from "./use-item-catalog"
import { ChosenStats, StatBadge, StatFilterButton, type StatFilterState } from "./warehouse-stat-filter"
import { itemMatchesCategory } from "@aov/ui/lib/item-layout"
import { ArcanaColorArt, arcanaColorName } from "./warehouse-parts"
import {
  warehouseText,
  type PublishedWarehouseRecord,
  type WarehouseGroup,
  type WarehouseKind,
} from "../../lib/warehouse-types"

interface ControlsProps {
  kind: WarehouseKind
  entries: PublishedWarehouseRecord[]
  groups: WarehouseGroup[]
  group: string
  params: URLSearchParams
  /** Changes filters kept in the address; a null value removes the filter. */
  onFilters: (changes: Record<string, string | null>) => void
  itemView: ItemCatalogView
  /** The catalog or its groups are still on their way: filters show without counts instead of counting nothing. */
  loading: boolean
}

function Chip({
  pressed,
  count,
  label,
  tone,
  accent,
  compact = false,
  onClick,
  children,
}: {
  pressed: boolean
  count?: number
  /** The accessible name, where the visible text is an abbreviation. */
  label?: string
  /** A colour of its own, such as an enchantment branch's: the chip's picture is ringed with it and it marks the choice. */
  tone?: string
  /** The colour a tab is marked in once chosen, such as a shop group's; the tabs fall back to gold. */
  accent?: string
  /** On a phone the chip shows its picture alone; the name stays the button's accessible name. */
  compact?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="wiki-warehouse-chip"
      aria-pressed={pressed}
      aria-label={label}
      data-tone={tone ? "" : undefined}
      data-compact={compact ? "" : undefined}
      style={tone || accent ? ({ "--chip-tone": tone, "--chip-accent": accent } as CSSProperties) : undefined}
      onClick={onClick}
    >
      {children}
      {count !== undefined && <small>{count}</small>}
    </button>
  )
}

function ChipGroup({
  label,
  wrap = false,
  tabs = false,
  chosen,
  caption,
  children,
}: {
  label: string
  wrap?: boolean
  /** Drawn as tabs on a rule, for a choice that changes what the page shows rather than narrowing it. */
  tabs?: boolean
  /** What is chosen; tabs that do not fit slide to bring it into view. */
  chosen?: string
  /** A short visible name before the chips; such a group is a secondary one and is drawn lighter. */
  caption?: string
  children: ReactNode
}) {
  // Tabs that do not fit the row slide sideways with a fade and an arrow at the end that hides more.
  if (tabs)
    return (
      <SlideRow
        className="wiki-warehouse-tabs"
        chosen={chosen}
        row={{ className: "wiki-warehouse-chips", role: "group", "aria-label": label, "data-tabs": "" }}
      >
        {children}
      </SlideRow>
    )
  return (
    <div
      className="wiki-warehouse-chips"
      role="group"
      aria-label={label}
      data-wrap={wrap || undefined}
      data-secondary={caption ? "" : undefined}
    >
      {caption && (
        <span className="wiki-warehouse-chips-caption" aria-hidden>
          {caption}
        </span>
      )}
      {children}
    </div>
  )
}

/** A group of choices inside the filter sheet, each with its name written out and room for a thumb. */
function SheetGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="wiki-warehouse-sheet-group">
      <legend>{label}</legend>
      <div>{children}</div>
    </fieldset>
  )
}

function SheetChoice({
  pressed,
  count,
  onClick,
  children,
}: {
  pressed: boolean
  count?: number
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button type="button" className="wiki-warehouse-sheet-choice" aria-pressed={pressed} onClick={onClick}>
      {children}
      {count !== undefined && <small>{count}</small>}
    </button>
  )
}

function useItemLabels() {
  const text = useWikiText()
  const sorts: [ItemSort, string][] = [
    ["tier", text("Theo cấp", "By tier")],
    ["price-desc", text("Giá cao trước", "Highest price")],
    ["price-asc", text("Giá thấp trước", "Lowest price")],
    ["name", text("Tên A–Z", "Name A–Z")],
  ]
  return { text, sorts, items: (count: number) => `${count} ${text("món", count === 1 ? "item" : "items")}` }
}

/** The shop's groups. The board always shows one of them; the list can show them all. */
function ItemCategories({
  view,
  groups,
  group,
  onFilters,
  loading,
  tabs = false,
}: Pick<ControlsProps, "groups" | "group" | "onFilters" | "loading"> & { view: ItemCatalogView; tabs?: boolean }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const board = view.layout === "shop"
  const active = board ? view.category : group
  return (
    <ChipGroup label={text("Nhóm trang bị", "Equipment category")} tabs={tabs} chosen={active}>
      {!board && (
        <Chip pressed={!group} onClick={() => onFilters({ group: null })}>
          {tabs && (
            <span className="wiki-warehouse-chip-tile">
              <WikiIcon name="all" size={18} />
            </span>
          )}
          {text("Tất cả", "All")}
        </Chip>
      )}
      {groups.map((category) => {
        const icon = category.icon?.currentVersion?.url
        return (
          <Chip
            key={category.code}
            pressed={active === category.code}
            accent={itemCategoryTone(category.code)}
            count={
              loading ? undefined : view.visible.filter((entry) => itemMatchesCategory(entry, category.code)).length
            }
            // The list drops the group when its chip is pressed again; the board always shows one group.
            onClick={() => {
              if (!board) onFilters({ group: group === category.code ? null : category.code })
              else if (active !== category.code) onFilters({ group: category.code })
            }}
          >
            {/* One tile for the uploaded picture and the drawn fallback alike; only the tabs draw it. */}
            <span className="wiki-warehouse-chip-tile">
              {icon ? (
                <WikiImage className="wiki-warehouse-chip-art" src={icon} alt="" width="20" height="20" />
              ) : (
                <ItemCategoryArtwork code={category.code} size={20} />
              )}
            </span>
            {warehouseText(category.translations, locale)?.name || category.code}
          </Chip>
        )
      })}
    </ChipGroup>
  )
}

function itemStatOptions(view: ItemCatalogView) {
  return ITEM_STAT_FILTERS.filter((filter) => view.counts[filter.key] || view.stats.includes(filter.key))
}

function toggled(values: readonly string[], value: string) {
  return values.includes(value) ? values.filter((current) => current !== value) : [...values, value]
}

/**
 * Board or list; `listing` says which one the page shows or, while it loads, is about to show. Where its words do not
 * fit, the two buttons show their icons only and name themselves on the Wiki's tip card.
 */
function ItemViewSwitch({ view, listing, labels }: { view: ItemCatalogView; listing: boolean; labels: boolean }) {
  const { text } = useItemLabels()
  const board = text("Sơ đồ", "Board")
  const list = text("Danh sách", "List")
  return (
    <div
      className="wiki-warehouse-switch"
      role="group"
      aria-label={text("Kiểu xem", "View")}
      data-labels={labels || undefined}
    >
      <WikiTip cut title={board}>
        <button type="button" aria-pressed={!listing} aria-label={board} onClick={() => view.setLayout("shop")}>
          <WikiIcon name="board" size={18} />
          <span data-cut="">{board}</span>
        </button>
      </WikiTip>
      <WikiTip cut title={list}>
        <button type="button" aria-pressed={listing} aria-label={list} onClick={() => view.setLayout("list")}>
          <WikiIcon name="rows" size={18} />
          <span data-cut="">{list}</span>
        </button>
      </WikiTip>
    </div>
  )
}

/**
 * The item catalog's tools on a wide screen, at the end of the catalog's first line, the same place on the board and
 * on the list: the stat filter, the order of the list and the view.
 */
export function ItemTools({ view, switchable }: { view: ItemCatalogView; switchable: boolean }) {
  const { text, sorts } = useItemLabels()
  const stats = itemStatOptions(view)
  const listing = view.layout === "list"
  return (
    <div className="wiki-warehouse-toolbar-end">
      {stats.length > 0 && <StatFilterButton view={view} options={stats} />}
      {listing && (
        <Select value={view.sort} onValueChange={(value) => view.setSort(value as ItemSort)}>
          <SelectTrigger className="wiki-warehouse-select" aria-label={text("Sắp xếp", "Sort")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent drawerTitle={text("Sắp xếp", "Sort")} position="popper" align="end">
            {sorts.map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {switchable && <ItemViewSwitch view={view} listing={listing} labels />}
    </div>
  )
}

function ItemControls({ groups, group, onFilters, itemView: view, loading }: ControlsProps) {
  const compact = usePageLayout() === "compact"
  const { text, sorts, items } = useItemLabels()
  const stats = itemStatOptions(view)
  const statsLabel = text("Chỉ số", "Stats")
  // Until the shop groups arrive the items can only be a list; the controls already show the view that will follow.
  const listing = (loading ? view.preferred : view.layout) === "list"
  const switchable = groups.length > 0 || loading
  const categories = groups.length > 0 && (
    <ItemCategories view={view} groups={groups} group={group} onFilters={onFilters} loading={loading} tabs={!compact} />
  )

  if (compact)
    return (
      <div className="wiki-warehouse-controls">
        <div className="wiki-warehouse-toolbar">
          <PublicFilterSheet
            title={text("Lọc trang bị", "Filter equipment")}
            triggerLabel={text("Lọc", "Filter")}
            count={view.stats.length}
            resetLabel={text("Xóa lọc", "Clear")}
            onReset={() => view.setStats([])}
            resultLabel={text(`Xem ${items(view.listed.length)}`, `Show ${items(view.listed.length)}`)}
          >
            {stats.length > 0 && (
              <SheetGroup label={statsLabel}>
                {stats.map((filter) => {
                  return (
                    <SheetChoice
                      key={filter.key}
                      pressed={view.stats.includes(filter.key)}
                      count={view.counts[filter.key] ?? 0}
                      onClick={() => view.setStats(toggled(view.stats, filter.key))}
                    >
                      <StatBadge filter={filter} size={26} />
                      {text(filter.vi, filter.en)}
                    </SheetChoice>
                  )
                })}
              </SheetGroup>
            )}
            {listing && (
              <SheetGroup label={text("Sắp xếp", "Sort")}>
                {sorts.map(([value, label]) => (
                  <SheetChoice key={value} pressed={view.sort === value} onClick={() => view.setSort(value)}>
                    {label}
                  </SheetChoice>
                ))}
              </SheetGroup>
            )}
          </PublicFilterSheet>
          {switchable && <ItemViewSwitch view={view} listing={listing} labels={false} />}
        </div>
        {categories}
      </div>
    )

  // The groups as tabs right above the catalog they switch, then the stats being filtered on; the tools sit on the
  // catalog's own first line (ItemTools).
  return (
    <div className="wiki-warehouse-controls">
      {categories}
      <ChosenStats view={view} options={stats} />
    </div>
  )
}

/**
 * The arcana controls work as the item ones do: the same stat filter with how many arcana each stat would leave, at
 * the end of the colors' row as it is at the end of the item groups' row.
 */
function ArcanaControls({ entries, group, params, onFilters }: ControlsProps) {
  const { locale } = useWikiContext()
  const compact = usePageLayout() === "compact"
  const text = useWikiText()
  const filters = arcanaFilters(params, group)
  const counts = arcanaStatCounts(entries, filters)
  const statView: StatFilterState = {
    stats: filters.stats,
    counts,
    setStats: (stats) => onFilters({ stats: stats.join(",") || null }),
  }
  const options = ITEM_STAT_FILTERS.filter((filter) => counts[filter.key] || filters.stats.includes(filter.key))
  const colors = (
    <ChipGroup label={text("Màu ngọc", "Arcana color")}>
      <Chip pressed={!filters.color} onClick={() => onFilters({ color: null, group: null })}>
        {/* Shorter on a phone, where the colors share their row with the filter. */}
        {compact ? text("Tất cả", "All") : text("Tất cả màu", "All colors")}
      </Chip>
      {ARCANA_COLORS.map((color) => (
        <Chip key={color} pressed={filters.color === color} onClick={() => onFilters({ color, group: null })}>
          <ArcanaColorArt color={color} />
          {arcanaColorName(color, locale)}
        </Chip>
      ))}
    </ChipGroup>
  )

  if (compact) {
    const shown = arcanaRows(entries, filters, locale).length
    return (
      // One row: the stat sheet as an icon, then the colors, which fit beside it on a phone.
      <div className="wiki-warehouse-controls">
        <div className="wiki-warehouse-toolbar">
          <PublicFilterSheet
            iconOnly
            title={text("Lọc ngọc", "Filter arcana")}
            triggerLabel={text("Lọc", "Filter")}
            count={filters.stats.length}
            resetLabel={text("Xóa lọc", "Clear")}
            onReset={() => statView.setStats([])}
            resultLabel={text(`Xem ${shown} ngọc`, `Show ${shown} arcana`)}
          >
            {options.length > 0 && (
              <SheetGroup label={text("Chỉ số", "Stats")}>
                {options.map((filter) => (
                  <SheetChoice
                    key={filter.key}
                    pressed={filters.stats.includes(filter.key)}
                    count={counts[filter.key] ?? 0}
                    onClick={() => statView.setStats(toggled(filters.stats, filter.key))}
                  >
                    <StatBadge filter={filter} size={26} />
                    {text(filter.vi, filter.en)}
                  </SheetChoice>
                ))}
              </SheetGroup>
            )}
          </PublicFilterSheet>
          {colors}
        </div>
      </div>
    )
  }

  // The colors and, at the end of their row, the stat filter; the stats being filtered on follow.
  return (
    <div className="wiki-warehouse-controls">
      <div className="wiki-warehouse-toolbar">
        {colors}
        {options.length > 0 && (
          <div className="wiki-warehouse-toolbar-end">
            <StatFilterButton
              view={statView}
              options={options}
              hint={text("Chỉ giữ ngọc có đủ các chỉ số đã chọn.", "Keeps arcana that have every stat chosen.")}
            />
          </div>
        )}
      </div>
      <ChosenStats view={statView} options={options} />
    </div>
  )
}

/** The branches alone: a catalog of a few dozen, drawn branch by branch. */
function EnchantmentControls({ entries, groups, group, onFilters, loading }: ControlsProps) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const branches = groups.length > 0 && (
    <ChipGroup label={text("Hệ phù hiệu", "Enchantment branch")}>
      <Chip pressed={!group} onClick={() => onFilters({ group: null })}>
        {text("Tất cả hệ", "All branches")}
      </Chip>
      {groups.map((branch) => {
        const icon = branch.icon?.currentVersion?.url
        const name = warehouseText(branch.translations, locale)?.name || branch.code
        return (
          <Chip
            key={branch.code}
            pressed={group === branch.code}
            label={icon ? name : undefined}
            count={
              loading
                ? undefined
                : entries.filter((entry) => entry.kind === "enchantments" && entry.content.branchCode === branch.code)
                    .length
            }
            tone={enchantmentBranchColor(branch)}
            compact={Boolean(icon)}
            onClick={() => onFilters({ group: group === branch.code ? null : branch.code })}
          >
            {icon && <WikiImage className="wiki-warehouse-chip-art" src={icon} alt="" width="20" height="20" />}
            <span className="wiki-warehouse-chip-name">{name}</span>
          </Chip>
        )
      })}
    </ChipGroup>
  )
  return <div className="wiki-warehouse-controls">{branches}</div>
}

/**
 * The filters of the catalog on screen. Finding an entry by name is the header search's job, so the talents, which
 * have no filter, have no controls.
 */
export function WarehouseControls(props: ControlsProps) {
  if (props.kind === "items") return <ItemControls {...props} />
  if (props.kind === "arcana") return <ArcanaControls {...props} />
  if (props.kind === "enchantments") return <EnchantmentControls {...props} />
  return null
}
