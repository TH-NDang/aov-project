import type { CSSProperties } from "react"
import { Link } from "react-router"
import { Check } from "lucide-react"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { cn } from "@aov/ui/lib/utils"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { STATUS_LABELS } from "@/features/esports/model/labels"
import { BOARD_PART_LABELS } from "@/features/esports/model/recording-board"
import { COVERED_PARTS, shareOf, type Coverage, type CoverageMeasure } from "../model/recording-coverage"
import { seasonLabel, yearInName } from "../model/season-name"
import type { CircuitRef } from "../model/tournament-groups"
import { overviewRows, overviewYear, overviewYears, type OverviewRow } from "../model/tournament-overview"
import { RegistryLogo } from "./registry-logo"
import { TeamRegionBadge } from "./team-region"

type Entry = DocumentView<TournamentContent>

const MEASURES: readonly (readonly [CoverageMeasure, string])[] = [
  ["ALL", "Tất cả"],
  ...COVERED_PARTS.map((part) => [part, BOARD_PART_LABELS[part]] as const),
]

/** Columns that keep to the width of a season rather than fill the table, such as those a filter leaves. */
const FEW_YEARS = 6

/** What the bars of the overview measure: everything a game records, or one part of it. */
export function MeasureTabs({
  value,
  onChange,
}: {
  value: CoverageMeasure
  onChange: (measure: CoverageMeasure) => void
}) {
  return (
    <FilterTabs label="Phần dữ liệu đang xem" className="border-b-0 p-0 @max-3xl:order-last @3xl:w-0 @3xl:flex-1">
      {MEASURES.map(([measure, label]) => (
        <FilterTab key={measure} active={value === measure} onClick={() => onChange(measure)}>
          {label}
        </FilterTab>
      ))}
    </FilterTabs>
  )
}

/**
 * Every tournament at once: a line for each circuit, a column for each year, and in it the seasons of that year with
 * how much of their games is recorded. A season opens its tournament, or with a part measured the games that lack it.
 * Where the columns have no room the seasons of a circuit stand side by side, beside its name or under it.
 */
export function TournamentOverview({
  entries,
  circuits,
  coverage,
  measure,
  published,
  href = (id) => `/tournaments/${id}`,
}: {
  entries: Entry[]
  circuits: ReadonlyMap<string, CircuitRef>
  /** Missing while the counts are on their way. */
  coverage?: ReadonlyMap<string, Coverage>
  measure: CoverageMeasure
  published?: ReadonlySet<string>
  href?: (id: string) => string
}) {
  const rows = overviewRows(entries, circuits)
  const years = overviewYears(entries)
  const open = (id: string) => (measure === "ALL" ? href(id) : `${href(id)}?step=record&show=${measure}`)
  return (
    <div
      className="@container"
      style={{ "--years": years.length, "--year-width": years.length < FEW_YEARS ? "9rem" : "1fr" } as CSSProperties}
    >
      <div
        aria-hidden="true"
        className="type-label hidden gap-x-4 border-b bg-muted/40 px-4 py-2.5 text-muted-foreground @5xl:grid @5xl:grid-cols-[13rem_minmax(0,1fr)]"
      >
        <span>Hệ thống giải</span>
        <span className="grid grid-cols-[repeat(var(--years),minmax(0,var(--year-width)))] gap-1.5">
          {years.map((year) => (
            <span key={year} className="px-1.5 tabular-nums">
              {year ?? "Chưa rõ"}
            </span>
          ))}
        </span>
      </div>
      <ul className="divide-y">
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid gap-x-4 gap-y-2 px-3 py-3 @2xl:grid-cols-[13rem_minmax(0,1fr)] @2xl:items-center @2xl:py-2 @3xl:px-4"
          >
            <RowHeading row={row} />
            <ul className="-mx-3 flex gap-1.5 overflow-x-auto overscroll-x-contain px-3 [scrollbar-width:none] @2xl:mx-0 @2xl:px-0 @5xl:grid @5xl:grid-cols-[repeat(var(--years),minmax(0,var(--year-width)))] @5xl:overflow-visible [&::-webkit-scrollbar]:hidden">
              {years.map((year, column) => {
                const seasons = row.entries.filter((entry) => overviewYear(entry) === year)
                if (!seasons.length) return null
                return (
                  <li
                    key={year}
                    style={{ "--column": column + 1 } as CSSProperties}
                    className="flex min-w-0 shrink-0 gap-1.5 @5xl:col-start-(--column) @5xl:row-start-1 @5xl:flex-col @5xl:justify-center"
                  >
                    {seasons.map((entry) => (
                      <SeasonTile
                        key={entry.id}
                        entry={entry}
                        year={year}
                        coverage={coverage?.get(entry.id)}
                        measure={measure}
                        published={published?.has(entry.id)}
                        href={open(entry.id)}
                      />
                    ))}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RowHeading({ row }: { row: OverviewRow }) {
  const mark = circuitMarkOf(row.circuit?.code)
  const newest = row.entries[0]!.content
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {mark ? (
        <CircuitMarkTile mark={mark} className="size-[42px] rounded-(--aov-radius-card) border" />
      ) : (
        <RegistryLogo url={newest.logoUrl} darkUrl={newest.logoDarkUrl} name={row.name} />
      )}
      <div className="min-w-0">
        <h2 className="line-clamp-2 text-sm font-bold" title={row.name}>
          {row.name}
        </h2>
        {row.region && (
          <span className="type-meta">
            <TeamRegionBadge code={row.region} />
          </span>
        )}
      </div>
    </div>
  )
}

/** What a pointer resting on a season reads: its full name, where it stands, and each part that is recorded. */
function tileHint({ content }: Entry, coverage: Coverage | undefined, published: boolean | undefined) {
  const lines = [content.name, STATUS_LABELS[content.status ?? "UNKNOWN"]]
  if (published !== undefined) lines[1] += published ? ", đang công khai" : ", chưa công khai"
  if (coverage) {
    lines.push(coverage.missing ? `${coverage.games} ván, thiếu ${coverage.missing}` : `${coverage.games} ván`)
    for (const part of COVERED_PARTS) {
      const share = coverage.shares[part]
      if (share !== null) lines.push(`${BOARD_PART_LABELS[part]}: ${share}%`)
    }
    if (coverage.changed) lines.push(`${coverage.changed} ván sửa sau khi xuất bản`)
  }
  return lines.join("\n")
}

function SeasonTile({
  entry,
  year,
  coverage,
  measure,
  published,
  href,
}: {
  entry: Entry
  year: number | null
  coverage?: Coverage
  measure: CoverageMeasure
  published?: boolean
  href: string
}) {
  const { name } = entry.content
  const label = seasonLabel(name, year)
  const share = coverage ? shareOf(coverage, measure) : null
  const whole = share === 100
  const done =
    share !== null
      ? `${measure === "ALL" ? "đã ghi" : BOARD_PART_LABELS[measure]} ${share}%`
      : coverage && !coverage.games
        ? "chưa có ván"
        : ""
  return (
    <Link
      to={href}
      aria-label={[name, published && "đang công khai", done].filter(Boolean).join(", ")}
      title={tileHint(entry, coverage, published)}
      className={cn(
        "relative flex h-9 min-w-28 items-center gap-1.5 overflow-hidden rounded-md border px-2 text-xs outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring @5xl:h-7 @5xl:min-w-0 @5xl:gap-1 @5xl:px-1.5",
        published && "border-(--aov-success)/60",
      )}
    >
      <span
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-0", whole ? "bg-(--aov-success-soft)" : "bg-primary/20")}
        style={{ width: `${share ?? 0}%` }}
      />
      <span className="relative min-w-0 flex-1 truncate">
        {label || (year ?? "–")}
        {label && year !== null && !yearInName(label) && (
          <span className="text-muted-foreground @5xl:hidden"> {year}</span>
        )}
      </span>
      <span className={cn("relative tabular-nums", share ? "font-medium" : "text-muted-foreground")}>
        {whole ? (
          <Check aria-hidden="true" className="size-3.5 text-(--aov-success)" />
        ) : share === null ? (
          coverage && "–"
        ) : (
          `${share}%`
        )}
      </span>
    </Link>
  )
}
