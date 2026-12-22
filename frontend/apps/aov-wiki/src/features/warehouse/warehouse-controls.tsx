import type { CSSProperties } from "react"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import type { ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { ITEM_STAT_FILTERS } from "@aov/ui/lib/item-description"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { ARCANA_COLORS, arcanaFilters, arcanaRows, arcanaStatCounts, type ItemCatalogView } from "./use-item-catalog"
import { ChosenStats, StatFilterButton, type StatFilterState } from "./warehouse-stat-filter"
import { ItemGroups, ItemGroupsWaiting } from "./item-groups"
import { ArcanaFilterBar, ItemFilterBar, itemStatOptions } from "./warehouse-filter-bar"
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
      style={tone ? ({ "--chip-tone": tone } as CSSProperties) : undefined}
      onClick={onClick}
    >
      {children}
      {count !== undefined && <small>{count}</small>}
    </button>
  )
}

function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="wiki-warehouse-chips" role="group" aria-label={label}>
      {children}
    </div>
  )
}

function ItemControls({ groups, onFilters, itemView: view, loading }: ControlsProps) {
  const compact = usePageLayout() === "compact"
  const stats = itemStatOptions(view)
  const choose = (code: string) => onFilters({ group: code })
  // The groups as tabs right above the board they switch, with the stat filter at the end of their line; the stats
  // being filtered on follow.
  const tabs = groups.length ? (
    <ItemGroups view={view} groups={groups} onChoose={choose} loading={loading} />
  ) : (
    loading && <ItemGroupsWaiting />
  )
  if (compact) return <ItemFilterBar view={view} tabs={tabs} stats={stats} />
  return (
    <div className="wiki-warehouse-controls">
      <div className="wiki-item-controls-line">
        {tabs}
        {stats.length > 0 && <StatFilterButton view={view} options={stats} />}
      </div>
      <ChosenStats view={view} options={stats} />
    </div>
  )
}

/** The arcana's colors, few enough to stand beside the page's name on a wide screen. */
export function ArcanaColors({ group, params, onFilters }: Pick<ControlsProps, "group" | "params" | "onFilters">) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const { color: chosen } = arcanaFilters(params, group)
  return (
    <ChipGroup label={text("Màu ngọc", "Arcana color")}>
      <Chip pressed={!chosen} onClick={() => onFilters({ color: null, group: null })}>
        {text("Tất cả màu", "All colors")}
      </Chip>
      {ARCANA_COLORS.map((color) => (
        <Chip key={color} pressed={chosen === color} onClick={() => onFilters({ color, group: null })}>
          <ArcanaColorArt color={color} />
          {arcanaColorName(color, locale)}
        </Chip>
      ))}
    </ChipGroup>
  )
}

type ArcanaFilterProps = Pick<ControlsProps, "entries" | "group" | "params" | "onFilters">

/** The arcana's stat filter, the same as the items': the stats to offer and how many arcana each would leave. */
function arcanaStatView({ entries, group, params, onFilters }: ArcanaFilterProps) {
  const filters = arcanaFilters(params, group)
  const counts = arcanaStatCounts(entries, filters)
  const view: StatFilterState = {
    stats: filters.stats,
    counts,
    setStats: (stats) => onFilters({ stats: stats.join(",") || null }),
  }
  const options = ITEM_STAT_FILTERS.filter((filter) => counts[filter.key] || filters.stats.includes(filter.key))
  return { filters, view, options }
}

/** The button of the arcana's stat filter, before the version at the end of the page's first line. */
export function ArcanaStatFilter(props: ArcanaFilterProps) {
  const text = useWikiText()
  const { view, options } = arcanaStatView(props)
  if (!options.length) return null
  return (
    <StatFilterButton
      view={view}
      options={options}
      hint={text("Chỉ giữ ngọc có đủ các chỉ số đã chọn.", "Keeps arcana that have every stat chosen.")}
    />
  )
}

/**
 * The filters above the arcana: a phone's filter bar; on a wide screen the colors and the stat filter stand on the
 * page's first line (warehouse-heading.tsx), so only the stats being filtered on are left to show.
 */
function ArcanaControls(props: ControlsProps) {
  const { locale } = useWikiContext()
  const compact = usePageLayout() === "compact"
  const { filters, view, options } = arcanaStatView(props)
  if (compact)
    return (
      <ArcanaFilterBar
        color={filters.color}
        stats={view}
        options={options}
        shown={arcanaRows(props.entries, filters, locale).length}
        onColor={(color) => props.onFilters({ color, group: null })}
      />
    )
  if (!view.stats.length) return null
  return (
    <div className="wiki-warehouse-controls">
      <ChosenStats view={view} options={options} />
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
