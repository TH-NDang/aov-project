import { memo } from "react"
import { ChevronDown } from "lucide-react"
import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { tierName } from "@aov/ui/lib/hero-tier"
import { HeroFace } from "@/components/hero-line"
import { NumberBox } from "./number-box"
import type { RankingHero, RankingMetric } from "./ranking-api"
import {
  METRICS,
  METRIC_ORDER,
  change,
  formatChange,
  tierMove,
  tierOf,
  type RankingRow,
  type RankingView,
  type SortKey,
} from "./ranking-model"
import type { TypedCells, TypedValues } from "./typed-values"
import "./ranking-table.css"

type OnType = (hero: RankingHero, metric: RankingMetric, text: string) => void

/**
 * Every hero of a snapshot with its numbers, each a box to type over, or by how much each number moved since another
 * snapshot. A heading sorts by its column, a second press turns the order round.
 */
export function RankingTable({
  rows,
  view,
  heads,
  typed,
  canWrite,
  onSort,
  onType,
}: {
  rows: readonly RankingRow[]
  view: Pick<RankingView, "sort" | "ascending" | "byChange">
  heads: Map<string, string> | undefined
  typed: TypedValues
  canWrite: boolean
  onSort: (key: SortKey) => void
  onType: OnType
}) {
  const { sort, ascending, byChange } = view
  const heading = (key: SortKey, label: string, title?: string) => (
    <th
      key={key}
      scope="col"
      data-key={key}
      aria-sort={key === sort ? (ascending ? "ascending" : "descending") : undefined}
    >
      <button type="button" title={title} onClick={() => onSort(key)}>
        <ChevronDown aria-hidden />
        {label}
      </button>
    </th>
  )
  return (
    <table className="rkt type-body">
      <colgroup>
        <col className="rkt-who-column" />
        <col className="rkt-tier-column" />
        <col span={METRIC_ORDER.length} />
      </colgroup>
      <thead className="type-meta">
        <tr>
          <th scope="col">Tướng</th>
          {heading("TIER", "Tier")}
          {METRIC_ORDER.map((metric) => heading(metric, METRICS[metric].short, METRICS[metric].label))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <Row
            key={row.hero.heroId}
            row={row}
            face={heads?.get(row.hero.heroCode)}
            typed={typed.get(row.hero.heroId)}
            sort={sort}
            byChange={byChange}
            canWrite={canWrite}
            onType={onType}
          />
        ))}
      </tbody>
    </table>
  )
}

const Row = memo(function Row({
  row,
  face,
  typed,
  sort,
  byChange,
  canWrite,
  onType,
}: {
  row: RankingRow
  face: string | undefined
  typed: TypedCells | undefined
  sort: SortKey
  byChange: boolean
  canWrite: boolean
  onType: OnType
}) {
  const { hero } = row
  const tier = tierOf(row)
  const moved = byChange ? tierMove(row) : null
  return (
    <tr>
      <th scope="row">
        <span className="rkt-who">
          <HeroFace url={face} />
          <span className="type-label truncate">{hero.nameOnScreen}</span>
          {byChange && !row.previous && <span className="type-meta">mới</span>}
        </span>
      </th>
      <td data-key="TIER">
        <span className="rkt-tier">
          {moved && <span className="type-meta">{tierName(moved.from)} →</span>}
          {tier ? <HeroTierMark tier={tier.tier} /> : "—"}
        </span>
      </td>
      {METRIC_ORDER.map((metric) => (
        <td key={metric} data-sorted={metric === sort || undefined}>
          {byChange ? (
            <Move metric={metric} delta={change(row, metric)} />
          ) : (
            <span className="rkt-cell">
              <NumberBox hero={hero} metric={metric} typed={typed?.[metric]} disabled={!canWrite} onType={onType} />
            </span>
          )}
        </td>
      ))}
    </tr>
  )
})

/** By how much a number moved; only a win rate has a good and a bad way to go. */
export function Move({ metric, delta }: { metric: RankingMetric; delta: number | null }) {
  const way = METRICS[metric].higherIsBetter && delta ? (delta > 0 ? "up" : "down") : undefined
  return (
    <span className="rkt-move" data-way={way}>
      {delta == null ? "—" : formatChange(metric, delta)}
    </span>
  )
}
