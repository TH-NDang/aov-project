import type { ReactNode } from "react"
import { NativeSelect } from "@/components/native-select"
import { MATCH_FILTERS, MATCH_FILTER_LABELS, type MatchFilter } from "../model/schedule-model"
import type { Workspace } from "../workspace/parts"
import "./schedule-toolbar.css"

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
    <NativeSelect aria-label="Lọc theo đội" value={teamId} onChange={(event) => onTeam(event.target.value)}>
      <option value="">Tất cả đội</option>
      {teamIds.map((id) => (
        <option key={id} value={id}>
          {ws.team(id).name}
        </option>
      ))}
    </NativeSelect>
  )
}

/** What the listed matches still need. A need no match has is left out. */
export function NeedFilter({
  filter,
  counts,
  onFilter,
}: {
  filter: MatchFilter
  counts: Record<MatchFilter, number>
  onFilter: (filter: MatchFilter) => void
}) {
  const options = MATCH_FILTERS.filter((value) => value === "ALL" || value === filter || counts[value] > 0).map(
    (value) => ({ value, label: value === "ALL" ? "Mọi trận" : MATCH_FILTER_LABELS[value], count: counts[value] }),
  )
  if (options.length < 2) return null
  return <CountedFilter label="Lọc trận theo việc còn thiếu" value={filter} options={options} onPick={onFilter} />
}

/** Narrows a list: every way with how much it leaves. */
export function CountedFilter<T extends string>({
  label,
  value: chosen,
  options,
  onPick,
}: {
  label: string
  value: T
  options: readonly { value: T; label: string; count: number }[]
  onPick: (value: T) => void
}) {
  return (
    <NativeSelect aria-label={label} value={chosen} onChange={(event) => onPick(event.target.value as T)}>
      {options.map(({ value, label: name, count }) => (
        <option key={value} value={value}>
          {name} ({count})
        </option>
      ))}
    </NativeSelect>
  )
}

/**
 * The line over a list: what narrows it, then what is done with all of it. A phone gives the stages a line of their
 * own, and the filters share theirs with the actions.
 */
export function ListBar({
  stages,
  filters,
  children,
}: {
  stages?: ReactNode
  filters?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="lsb">
      {stages}
      {filters && <div className="lsb-filters">{filters}</div>}
      <div className="lsb-end">{children}</div>
    </div>
  )
}
