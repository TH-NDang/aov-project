import { useMemo } from "react"
import { useSearchParams } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../../../components/stream-locale"
import { regionOptions, passesFilter, type DirectoryFilter } from "../../../lib/competition-filters"
import { competitionMatches } from "../../../lib/match-model"
import { knownScheduleDay, matchSearchKey, scheduleDay, scheduleParts } from "../../../lib/match-schedule"
import { useNow } from "../../../lib/use-now"
import { RegionChips } from "../../../components/region-chips"
import { scheduleDayLabel, scheduleScope, ScheduleScopePills } from "./schedule-controls"

/** How far from now a day may be to stand on the strip of days. */
const AROUND = 45 * 86_400_000

/** The directory's tab and filters, kept in the address, and the competitions that pass them. */
export function useDirectoryFilters(items: CompetitionView[]) {
  const [params, setParams] = useSearchParams()
  const asked = params.get("tab")
  const tab = asked === "schedule" || asked === "seasons" ? asked : "competitions"
  const region = (tab === "schedule" && params.get("region")) || "all"
  const search = params.get("q") || ""
  const searching = !!search.trim()
  const filter: DirectoryFilter = { region, search }
  // The busiest region comes first.
  const regions = regionOptions(items, filter, (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const update = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (!value || value === "all" || (key === "tab" && value === "competitions")) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: key === "q" },
    )
  return {
    params,
    tab,
    filter,
    region,
    search,
    searching,
    regions: regions.map(([code]) => code),
    update,
    visible: items.filter((view) => passesFilter(view, filter)),
    listKey: [region, search].join("|"),
    clearFilters: () => setParams(tab === "competitions" ? {} : { tab }),
  }
}

export type DirectoryFilterState = ReturnType<typeof useDirectoryFilters>

/**
 * The schedule tab: every match of the competitions that pass the filters. Its search also reads team names, and the
 * day chosen on the strip is named above the list.
 */
export function useDirectorySchedule(data: CompetitionView[] | undefined, filters: DirectoryFilterState) {
  const { languageTag } = useStreamLocale()
  const { params, tab, filter, region, search } = filters
  const timeZone = useUserTimeZone()
  const schedule = tab === "schedule"
  const matches = useMemo(
    () => (schedule ? competitionMatches(data || []).map((entry) => ({ entry, key: matchSearchKey(entry) })) : []),
    [data, schedule],
  )
  const switchable = useMemo(() => {
    const whole = scheduleParts(matches.map(({ entry }) => entry))
    return whole.upcoming.length > 0 && whole.results.length > 0
  }, [matches])
  const scope = switchable ? scheduleScope(params.get("scope")) : "all"
  const needle = foldSearchText(search.trim())
  const narrowed = matches
    .filter(
      ({ entry, key }) =>
        passesFilter(entry.competition, { ...filter, search: "" }) && (!needle || key.includes(needle)),
    )
    .map(({ entry }) => entry)
  const day = knownScheduleDay(narrowed, timeZone, params.get("date"))
  // The days worth choosing from are those around now: the schedule reaches back years.
  const now = useNow()
  const near = narrowed.filter(({ match }) => Math.abs(Date.parse(match.scheduledAt || "") - now) < AROUND)
  return {
    switchable,
    scope,
    fixtures: scheduleParts(day ? narrowed.filter((entry) => scheduleDay(entry, timeZone) === day) : narrowed),
    filtered: region !== "all" || !!needle || scope !== "all",
    dayLabel: day && scheduleDayLabel(day, languageTag),
    listKey: [region, day, needle].join("|"),
    near,
    day,
  }
}

export type DirectoryScheduleState = ReturnType<typeof useDirectorySchedule>

/** What is ahead or played, and where. */
export function ScheduleBar({
  filters: { region, regions, update },
  schedule: { switchable, scope },
}: {
  filters: DirectoryFilterState
  schedule: DirectoryScheduleState
}) {
  if (!switchable && regions.length < 2 && region === "all") return null
  return (
    <div className="tn-schedule-bar">
      {switchable && (
        <ScheduleScopePills value={scope} onChange={(value) => update("scope", value)} className="tn-schedule-scope" />
      )}
      <RegionChips
        regions={regions}
        value={region}
        onChange={(value) => update("region", value)}
        className="tn-schedule-regions"
      />
    </div>
  )
}
