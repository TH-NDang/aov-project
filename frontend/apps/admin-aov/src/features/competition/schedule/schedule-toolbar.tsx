import { legName } from "@aov/community-contracts"
import { NativeSelect } from "@/components/native-select"
import { cn } from "@aov/ui/lib/utils"
import type { LegSummary } from "../model/round-boxes"
import { MATCH_FILTERS, MATCH_FILTER_LABELS, type MatchFilter } from "../model/schedule-model"
import type { Workspace } from "../workspace/parts"
import { daySpan } from "./round-box-grid"

/** Whose matches are listed. */
export function TeamFilter({
  ws,
  teamIds,
  teamId,
  onTeam,
}: {
  ws: Workspace
  teamIds: string[]
  teamId: string
  onTeam: (teamId: string) => void
}) {
  return (
    <NativeSelect
      aria-label="Lọc theo đội"
      className="w-full"
      value={teamId}
      onChange={(event) => onTeam(event.target.value)}
    >
      <option value="">Tất cả đội</option>
      {teamIds.map((id) => (
        <option key={id} value={id}>
          {ws.team(id).name}
        </option>
      ))}
    </NativeSelect>
  )
}

/**
 * What the listed matches still need. A filter with nothing in it is left out. On a phone the chips keep one line and
 * scroll sideways, so they never push the matches down.
 */
export function NeedFilter({
  filter,
  counts,
  scroll,
  onFilter,
}: {
  filter: MatchFilter
  counts: Record<MatchFilter, number>
  scroll?: boolean
  onFilter: (filter: MatchFilter) => void
}) {
  const shown = MATCH_FILTERS.filter((value) => value === "ALL" || value === filter || counts[value] > 0)
  if (shown.length < 2) return null
  return (
    <div
      className={cn(
        "flex min-w-0 gap-1.5",
        scroll ? "-mx-4 overflow-x-auto px-4 [&::-webkit-scrollbar]:hidden" : "flex-wrap",
      )}
      role="group"
      aria-label="Lọc trận theo việc còn thiếu"
    >
      {shown.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={filter === value}
          onClick={() => onFilter(filter === value ? "ALL" : value)}
          className={cn(
            "type-label inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 whitespace-nowrap transition-colors",
            filter === value
              ? "border-primary bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {MATCH_FILTER_LABELS[value]}
          <span className="tabular-nums opacity-80">{counts[value]}</span>
        </button>
      ))}
    </div>
  )
}

const STEP_WORDS: Record<LegSummary["kind"], string> = {
  ROUND: "vòng",
  WEEK: "tuần",
  MATCHDAY: "ngày thi đấu",
  DAY: "ngày",
  ALL: "",
}

/**
 * Which leg of a league played more than once is listed: both, or one, each with how many of its matches have a score.
 * A wide screen adds the days and rounds of the leg picked.
 */
export function LegFilter({
  legs,
  leg,
  full,
  onLeg,
}: {
  legs: LegSummary[]
  leg?: LegSummary
  /** Whether the choices fill the row, as on a phone. */
  full?: boolean
  onLeg: (leg?: number) => void
}) {
  const options = [undefined, ...legs]
  return (
    <div className={cn("flex min-w-0 items-center gap-3", full && "w-full")}>
      <div className={cn("flex rounded-md border bg-card p-0.5", full && "w-full")} role="group" aria-label="Lượt">
        {options.map((option) => {
          const pressed = option?.leg === leg?.leg
          return (
            <button
              key={option?.leg ?? "all"}
              type="button"
              aria-pressed={pressed}
              onClick={() => onLeg(option?.leg)}
              className={cn(
                "type-label inline-flex h-8 items-center justify-center gap-1.5 rounded px-3 whitespace-nowrap",
                full && "flex-1 px-2",
                pressed ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option ? legName(option.leg, option.count, (vietnamese) => vietnamese) : full ? "Cả hai" : "Cả hai lượt"}
              {option && (
                <span
                  className={cn(
                    "tabular-nums",
                    option.scored === option.total ? "text-(--aov-success)" : "text-(--aov-warning)",
                  )}
                >
                  {option.scored}/{option.total}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {!full && leg && (
        <span className="type-meta whitespace-nowrap max-2xl:hidden">
          {[daySpan(leg.first, leg.last), STEP_WORDS[leg.kind] && `${leg.boxes} ${STEP_WORDS[leg.kind]}`]
            .filter(Boolean)
            .join(" · ")}
        </span>
      )}
    </div>
  )
}
