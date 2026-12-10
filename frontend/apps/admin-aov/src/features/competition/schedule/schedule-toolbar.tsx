import { NativeSelect } from "@/components/native-select"
import { cn } from "@aov/ui/lib/utils"
import { MATCH_FILTERS, MATCH_FILTER_LABELS, type MatchFilter } from "../model/schedule-model"
import type { Workspace } from "../workspace/parts"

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
  const options = MATCH_FILTERS.filter((value) => value === "ALL" || value === filter || counts[value] > 0).map(
    (value) => ({ value, label: MATCH_FILTER_LABELS[value], count: counts[value] }),
  )
  if (options.length < 2) return null
  return (
    <FilterChips
      label="Lọc trận theo việc còn thiếu"
      value={filter}
      options={options}
      scroll={scroll}
      onPick={(value) => onFilter(filter === value ? "ALL" : value)}
    />
  )
}

/** Narrows a list: one chip for each way, with how much it leaves. */
export function FilterChips<T extends string>({
  label,
  value: chosen,
  options,
  scroll,
  onPick,
}: {
  label: string
  value: T
  options: readonly { value: T; label: string; count: number }[]
  /** One line that scrolls sideways, as on a phone. */
  scroll?: boolean
  onPick: (value: T) => void
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 gap-1.5",
        scroll ? "-mx-4 overflow-x-auto px-4 [&::-webkit-scrollbar]:hidden" : "flex-wrap",
      )}
      role="group"
      aria-label={label}
    >
      {options.map(({ value, label: name, count }) => (
        <button
          key={value}
          type="button"
          aria-pressed={chosen === value}
          onClick={() => onPick(value)}
          className={cn(
            "type-label inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 whitespace-nowrap transition-colors",
            chosen === value
              ? "border-primary bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {name}
          <span className="tabular-nums opacity-80">{count}</span>
        </button>
      ))}
    </div>
  )
}
