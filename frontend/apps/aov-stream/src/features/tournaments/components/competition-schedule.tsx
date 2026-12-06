import type { ReactNode } from "react"
import { useSearchParams } from "react-router"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { stageName } from "../../../lib/match-labels"
import type { CompetitionMatch } from "../../../lib/match-model"
import { knownScheduleDay, matchSides, scheduleDay, scheduleParts } from "../../../lib/match-schedule"
import { hasRounds, scheduleRounds } from "../../../lib/schedule-rounds"
import { DayStrip } from "./day-strip"
import { FilterMenu, FilterTokens, type FilterGroup } from "./filter-menu"
import { scheduleDayLabel, scheduleScope, ScheduleScopePills, type FilterOption } from "./schedule-controls"
import { ScheduleEmpty, ScheduleList, ScheduleNote } from "./schedule-list"
import type { ScheduleTools } from "./schedule-head"
import { ScheduleRounds } from "./schedule-rounds"

const FILTER_KEYS = ["scope", "stage", "team", "date"]

/**
 * The ways a schedule reads. There is no switch between them: a competition with stages to draw shows them (`board`),
 * each the way its format is read, a league's table with its rounds under it; only a competition with nothing to draw
 * falls back to its rounds, or to its days where the rounds tell nothing more.
 */
type ScheduleView = "board" | "days" | "rounds"

/**
 * Whether a competition has a stage to draw: a bracket or a Swiss sheet, which any stage played but a round robin is,
 * or the table of one.
 */
function drawable(entries: CompetitionMatch[]) {
  const content = entries[0]?.competition.content
  if (!content) return false
  return content.plan.stages.some(
    (stage) =>
      content.standings.some((table) => table.stageCode === stage.code) ||
      (stage.format !== "ROUND_ROBIN" && entries.some((entry) => entry.match.stageCode === stage.code)),
  )
}

/** The filters of a competition's schedule, kept in the address. */
function useScheduleFilters(entries: CompetitionMatch[], boarded: boolean) {
  const timeZone = useUserTimeZone()
  const [params, setParams] = useSearchParams()
  const change = (edit: (next: URLSearchParams) => void) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      edit(next)
      return next
    })
  const update = (key: string, value: string) =>
    change((next) => (!value || value === "all" ? next.delete(key) : next.set(key, value)))
  const clear = () => change((next) => FILTER_KEYS.forEach((key) => next.delete(key)))

  const content = entries[0]?.competition.content
  const teams = content?.teams ?? {}
  const stages = (content?.plan.stages ?? []).filter((item) =>
    entries.some((entry) => entry.match.stageCode === item.code),
  )
  const teamIds = [...new Set(entries.flatMap((entry) => matchSides(entry).flatMap((side) => side.teamId ?? [])))]
    .filter((id) => teams[id])
    .sort((a, b) => teams[a]!.name.localeCompare(teams[b]!.name, "vi"))
  const requested = { stage: params.get("stage"), team: params.get("team") }
  const stage = stages.some((item) => item.code === requested.stage) ? requested.stage! : "all"
  const team = requested.team && teamIds.includes(requested.team) ? requested.team : "all"
  const day = knownScheduleDay(entries, timeZone, params.get("date"))
  const whole = scheduleParts(entries)
  const switchable = whole.upcoming.length > 0 && whole.results.length > 0
  const scope = switchable ? scheduleScope(params.get("scope")) : "all"
  const narrowed = entries.filter(
    (entry) =>
      (stage === "all" || entry.match.stageCode === stage) &&
      (team === "all" || matchSides(entry).some((side) => side.teamId === team)),
  )
  const shown = scheduleParts(narrowed.filter((entry) => !day || scheduleDay(entry, timeZone) === day))
  // Reading by rounds is offered where the rounds tell more than the days, a league's weeks for one.
  const roundable = hasRounds(scheduleRounds(entries, timeZone))
  // Stages to draw show the way their formats are read; the rounds stand alone where there is nothing to draw, and the
  // list by day only where the rounds tell no more than the days.
  const view: ScheduleView = boarded ? "board" : roundable ? "rounds" : "days"
  const kept = new Set(narrowed.map((entry) => entry.match.key))
  const parts = view === "rounds" ? scheduleRounds(entries, timeZone, (entry) => kept.has(entry.match.key)) : []
  const ahead = new Set(whole.upcoming.map((entry) => entry.match.key))
  const upcoming = (entry: CompetitionMatch) => ahead.has(entry.match.key)
  const rounds = { roundable, view, parts, upcoming }
  return { update, clear, stages, stage, teams, teamIds, team, day, switchable, scope, narrowed, shown, rounds }
}

/**
 * The schedule of one competition. Where it has stages to draw it shows them (`board`), each the way its format is
 * read: a league's table with its rounds under it, a Swiss stage's sheet, a bracket. A competition with nothing to draw
 * reads by round where its rounds tell more than its days, else lists its matches under their days on a strip of days.
 * Stage and team filter each way; on the board the team chosen is the one followed through it. A filter with a single
 * value is not offered, and the quick switch only appears off the board, while the competition has both matches ahead
 * and matches played. The `head` goes above it all; on the board, where the filters are all the controls there are,
 * it holds them, so they take no line of their own.
 */
export function CompetitionSchedule({
  entries,
  board,
  head,
}: {
  entries: CompetitionMatch[]
  board?: ReactNode
  head?: (tools?: ScheduleTools) => ReactNode
}) {
  const { text, languageTag } = useStreamLocale()
  const boarded = board != null && drawable(entries)
  const filters = useScheduleFilters(entries, boarded)
  const { update, clear, stages, stage, teams, teamIds, team, day, switchable, scope, narrowed, shown, rounds } =
    filters
  const byRound = rounds.view === "rounds"
  const onBoard = rounds.view === "board"
  const groups: FilterGroup[] = [
    {
      key: "stage",
      label: text("Giai đoạn", "Stage"),
      value: stage,
      options: stages.map((item): FilterOption => [item.code, stageName(item.name)]),
    },
    {
      key: "team",
      label: text("Đội", "Team"),
      value: team,
      options:
        teamIds.length > 2
          ? teamIds.map((id): FilterOption => {
              const { name, shortName, logoUrl, logoDarkUrl } = teams[id]!
              return [id, name, <StreamImage src={logoUrl} darkSrc={logoDarkUrl} logo name={shortName || name} />]
            })
          : [],
    },
  ]
  const active = Number(stage !== "all") + Number(team !== "all")
  const total = byRound
    ? narrowed.length
    : (scope === "results" ? 0 : shown.upcoming.length) + (scope === "upcoming" ? 0 : shown.results.length)
  const counted = total.toLocaleString(languageTag)
  const controlled = (switchable && !onBoard) || stages.length > 1 || teamIds.length > 2
  // On the board the filters are the only controls, so the head holds them on its line.
  const held = onBoard && !!head
  const menu = (className?: string, align?: "start" | "end") => (
    <FilterMenu
      title={text("Lọc trận đấu", "Filter matches")}
      groups={groups}
      result={text(`${counted} trận`, `${counted} ${total === 1 ? "match" : "matches"}`)}
      onChange={update}
      onReset={clear}
      className={className}
      align={align}
    />
  )
  const tokens = <FilterTokens groups={groups} onChange={update} onReset={clear} />
  return (
    <>
      {head?.(held && controlled ? { filter: menu(undefined, "end"), tokens } : undefined)}
      <div className="tn-schedule-view">
        {controlled && !held && (
          <div className="tn-schedule-bar">
            {switchable && !byRound && !onBoard && (
              <ScheduleScopePills
                value={scope}
                onChange={(value) => update("scope", value)}
                className="tn-schedule-scope"
              />
            )}
            {menu(switchable || onBoard ? "tn-schedule-filter" : undefined, switchable || onBoard ? "end" : "start")}
            {tokens}
          </div>
        )}
        {onBoard ? (
          board
        ) : byRound ? (
          rounds.parts.length ? (
            <ScheduleRounds parts={rounds.parts} upcoming={rounds.upcoming} />
          ) : (
            <ScheduleEmpty filtered={active > 0} onClear={clear} />
          )
        ) : (
          <>
            <DayStrip entries={narrowed} value={day} onChange={(value) => update("date", value)} />
            <ScheduleNote day={day && scheduleDayLabel(day, languageTag)} onClear={() => update("date", "")} />
            <ScheduleList
              upcoming={shown.upcoming}
              results={shown.results}
              scope={scope}
              listKey={`${stage}:${team}:${day}`}
              empty={
                <ScheduleEmpty filtered={active > 0 || !!day || scope !== "all"} onClear={day ? undefined : clear} />
              }
            />
          </>
        )}
      </div>
    </>
  )
}
