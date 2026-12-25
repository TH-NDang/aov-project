import { useState, type ReactNode } from "react"
import { ITEM_STAT_FILTERS, type ItemStatFilterDefinition } from "@aov/ui/lib/item-description"
import {
  usePinnedFilterBar,
  WikiFilterBar,
  WikiFilterChoices,
  WikiFilterClear,
  WikiFilterField,
  WikiFilterSheet,
} from "../../components/wiki-filter-bar"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { ARCANA_COLORS, type ArcanaColor, type ItemCatalogView } from "./use-item-catalog"
import { ArcanaColorArt, arcanaColorName } from "./warehouse-parts"
import { ChosenStats, StatBadge, type StatFilterState } from "./warehouse-stat-filter"

/** The stats some item of the view has, or that are chosen. */
export function itemStatOptions(view: ItemCatalogView) {
  return ITEM_STAT_FILTERS.filter((filter) => view.counts[filter.key] || view.stats.includes(filter.key))
}

function toggled(values: readonly string[], value: string) {
  return values.includes(value) ? values.filter((current) => current !== value) : [...values, value]
}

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

/**
 * The item catalog's controls on a phone, on the Wiki's filter bar pinned under the header: the shop groups as tabs,
 * each one tap away, then the stats, which open their own sheet. The stats being filtered on stand under the bar, each
 * a tap from being taken off, so the tabs keep their places.
 */
export function ItemFilterBar({
  view,
  tabs,
  stats,
}: {
  view: ItemCatalogView
  tabs: ReactNode
  stats: ItemStatFilterDefinition[]
}) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const pinned = usePinnedFilterBar(true)
  const name = text("Chỉ số", "Stats")
  const stat = statsField(view, stats, name)
  const left = view.listed.length
  return (
    <>
      <WikiFilterBar ref={pinned.bar} label={text("Lọc trang bị", "Filter equipment")}>
        {tabs}
        {stats.length > 0 && (
          <WikiFilterField
            mark={stat.mark}
            name={name}
            chosen={stat.chosen}
            count={stat.count}
            markOnly
            aria-expanded={open}
            onClick={() => setOpen(true)}
          />
        )}
      </WikiFilterBar>
      {stat.chosen && (
        <div className="wiki-item-chosen-stats">
          <ChosenStats view={view} options={stats} />
        </div>
      )}
      <WikiFilterSheet
        open={open}
        onOpenChange={setOpen}
        title={name}
        onClear={() => view.setStats([])}
        canClear={stat.chosen}
        show={text(`Xem ${left} món`, `Show ${left} ${left === 1 ? "item" : "items"}`)}
      >
        <StatTiles view={view} options={stats} />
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
