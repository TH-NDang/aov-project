import type { ReactNode } from "react"
import { cn } from "@aov/ui/lib/utils"
import {
  formatItemGrantAmount,
  formatItemStatValue,
  itemGrantConditions,
  itemGrantScalings,
  ITEM_STAT_FILTERS,
  type ItemGrantedStat,
  type ItemTextStat,
} from "@aov/ui/lib/item-description"
import { statShifts } from "@aov/ui/lib/stat-shifts"
import { ItemStatIcon } from "./item-stat-icons"
import { ShiftedFigure, ShiftedName } from "./shifted"
import { useWarehouseText } from "./warehouse-view"

function StatArt({ stat, size }: { stat: Pick<ItemTextStat, "key">; size: number }) {
  return <ItemStatIcon group={statFilterKey(stat)} size={size} className="shrink-0" />
}

/** The reader-facing stat group a stat belongs to (`ITEM_STAT_FILTERS`), for pages that mark each group. */
function statFilterKey(stat: Pick<ItemTextStat, "key">) {
  return ITEM_STAT_FILTERS.find((filter) => stat.key && filter.stats.includes(stat.key))?.key
}

function PassiveTag({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <span
      className={cn(
        "rounded px-1.5 text-xs font-medium whitespace-nowrap",
        strong ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  )
}

function UniqueTag() {
  const t = useWarehouseText()
  return <PassiveTag>{t("Duy nhất", "Unique")}</PassiveTag>
}

/** The same stat in two versions of an item: a flat amount and a percentage of one stat are lines of their own. */
const statLine = (stat: ItemTextStat) => `${stat.key ?? stat.label}${stat.percent ? "%" : ""}`

/** Every stat with its icon and value, one to a row so numbers line up for comparison. */
export function ItemStatList({
  stats,
  before,
}: {
  stats: ItemTextStat[]
  /** The stats of the version compared with, whose figures then stand struck beside those that changed. */
  before?: ItemTextStat[]
  /** @deprecated Stats are written as the game writes them, so the locale no longer changes them. */
  locale?: string
}) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-x-5">
      {statShifts(stats, before, statLine).map((line, index) => (
        <div key={index} className="flex min-w-0 items-center gap-2 border-b py-1.5">
          <StatArt stat={line.stat} size={22} />
          <dt className="min-w-0 flex-1 text-sm">
            <span className="flex flex-wrap items-center gap-x-1.5">
              <ShiftedName line={line}>{line.stat.label}</ShiftedName>
              {line.stat.unique && <UniqueTag />}
            </span>
            {line.stat.note && <span className="type-meta block">{line.stat.note}</span>}
          </dt>
          <dd className="text-sm font-semibold tabular-nums">
            <ShiftedFigure line={line} format={formatItemStatValue} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * Stats the effects grant, apart from the fixed stats above them: each row names the effect and says how the amount
 * grows, its cap and how long it lasts, because none of these is a stat the item simply has.
 */
export function ItemGrantedStatList({ granted, locale }: { granted: ItemGrantedStat[]; locale: string }) {
  const t = useWarehouseText()
  if (!granted.length) return null
  return (
    <div className="space-y-1">
      <h4 className="type-label text-muted-foreground">{t("Từ hiệu ứng", "From effects")}</h4>
      {/* One row each: a granted stat carries its effect and conditions, which need the full width to read. */}
      <dl>
        {granted.map((grant, index) => {
          const amount = formatItemGrantAmount(grant)
          const scalings = itemGrantScalings(grant)
          // The effect and its conditions read as one phrase ("magic shield, for 5 seconds"); plates would crowd the column.
          const meta = [grant.effect, ...itemGrantConditions(grant, locale)].filter(Boolean).join(", ")
          return (
            <div key={index} className="flex min-w-0 items-center gap-2 border-b border-dashed py-1.5">
              <StatArt stat={grant} size={22} />
              <dt className="min-w-0 flex-1 text-sm">
                <span className="flex flex-wrap items-center gap-x-1.5">
                  {grant.label}
                  {grant.active && <PassiveTag strong>{t("Kích hoạt", "Active")}</PassiveTag>}
                  {grant.unique && <UniqueTag />}
                </span>
                {meta && <span className="type-meta block">{meta}</span>}
              </dt>
              <dd className="shrink-0 text-right text-sm whitespace-nowrap tabular-nums">
                {amount && <span className="block font-semibold">{amount}</span>}
                {scalings.map((scaling) => (
                  <span key={scaling} className={cn("block", amount ? "type-meta" : "font-semibold")}>
                    {amount ? `(${scaling})` : scaling}
                  </span>
                ))}
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}

/** The stats of a card in one line of icons and numbers; the label stays available to hover and screen readers. */
export function ItemStatChips({
  stats,
  limit = 4,
  className,
}: {
  stats: ItemTextStat[]
  /** @deprecated Stats are written as the game writes them, so the locale no longer changes them. */
  locale?: string
  limit?: number
  className?: string
}) {
  if (!stats.length) return null
  return (
    <span className={cn("flex flex-wrap gap-x-2 gap-y-0.5", className)}>
      {stats.slice(0, limit).map((stat, index) => (
        <span
          key={index}
          title={`${formatItemStatValue(stat)} ${stat.label}`}
          className="item-stat-chip inline-flex items-center gap-0.5 text-xs tabular-nums"
        >
          <StatArt stat={stat} size={14} />
          {formatItemStatValue(stat)}
          <span className="sr-only">{stat.label}</span>
        </span>
      ))}
    </span>
  )
}
