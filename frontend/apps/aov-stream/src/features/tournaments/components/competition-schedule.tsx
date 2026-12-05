import type { ReactNode } from "react"
import { useSearchParams } from "react-router"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { stageName } from "../../../lib/match-labels"
import type { CompetitionMatch } from "../../../lib/match-model"
import { knownScheduleDay, matchSides, scheduleDay, scheduleParts } from "../../../lib/match-schedule"
import { hasRounds, openingPart, scheduleRounds } from "../../../lib/schedule-rounds"
import { ChoiceTrack } from "./choice-track"
import { DayStrip } from "./day-strip"
import { FilterMenu, FilterTokens, type FilterGroup } from "./filter-menu"
import { scheduleDayLabel, scheduleScope, ScheduleScopePills, type FilterOption } from "./schedule-controls"
import { ScheduleEmpty, ScheduleList, ScheduleNote } from "./schedule-list"
import { ScheduleRounds } from "./schedule-rounds"

const FILTER_KEYS = ["scope", "stage", "team", "date"]

/**
 * The ways to read a schedule, with their names in Vietnamese and in English. The list by day is offered no more (the
 * owner's choice): the sheet and the month calendar above it show the days. It stays only where there is neither a
 * stage to draw nor rounds to read by.
 */
type ScheduleView = "board" | "days" | "rounds"
const VIEWS: [ScheduleView, readonly [string, string]][] = [
  ["board", ["Sơ đồ", "Bracket"]],
  ["rounds", ["Theo vòng", "By round"]],
]

/** Whether the address leaves the schedule on its bracket, the way it opens where there is one. */
export const boardShown = (params: URLSearchParams) => params.get("view") !== "rounds"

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
  // The bracket opens first where there is one, the rounds where there is none; the list by day is left for a
  // competition with neither.
  const view: ScheduleView = boarded && (boardShown(params) || !roundable) ? "board" : roundable ? "rounds" : "days"
  const kept = new Set(narrowed.map((entry) => entry.match.key))
  const parts = view === "rounds" ? scheduleRounds(entries, timeZone, (entry) => kept.has(entry.match.key)) : []
  const ahead = new Set(whole.upcoming.map((entry) => entry.match.key))
  const upcoming = (entry: CompetitionMatch) => ahead.has(entry.match.key)
  const part = parts.find((item) => item.key === params.get("part")) ?? openingPart(parts, upcoming)
  const rounds = { roundable, view, parts, part, upcoming }
  return { update, clear, stages, stage, teams, teamIds, team, day, switchable, scope, narrowed, shown, rounds }
}

/**
 * The schedule of one competition. Where it has stages to draw it opens on them (`board`), each stage as its organizer's
 * sheet with the days and hours of its matches; where its rounds tell more than its days, a league's weeks, it also
 * reads by round. Only a competition with neither lists its matches under their days on a strip of days. Stage and team filter each way; on the bracket the team chosen is the one followed through it. A filter with
 * a single value is not offered, and the quick switch only appears while the competition has both matches ahead and
 * matches played.
 */
export function CompetitionSchedule({ entries, board }: { entries: CompetitionMatch[]; board?: ReactNode }) {
  const { text, languageTag } = useStreamLocale()
  const boarded = board != null && drawable(entries)
  const filters = useScheduleFilters(entries, boarded)
  const { update, clear, stages, stage, teams, teamIds, team, day, switchable, scope, narrowed, shown, rounds } =
    filters
  const byRound = rounds.view === "rounds"
  const onBoard = rounds.view === "board"
  const views = VIEWS.filter(([key]) => (key === "board" ? boarded : rounds.roundable))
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
  return (
    <div className="tn-schedule-view">
      {(views.length > 1 || switchable || stages.length > 1 || teamIds.length > 2) && (
        <div className="tn-schedule-bar">
          {views.length > 1 && (
            <ChoiceTrack
              label={text("Cách xem lịch", "How the schedule reads")}
              size="small"
              className="tn-schedule-scope"
              value={rounds.view}
              choices={views.map(([key, name]) => ({ key, name: text(...name) }))}
              // The bracket is where the tab opens, so choosing it leaves the address without a way of its own.
              onChoose={(value) => update("view", value === "board" ? "" : value)}
            />
          )}
          {switchable && !byRound && !onBoard && (
            <ScheduleScopePills
              value={scope}
              onChange={(value) => update("scope", value)}
              className="tn-schedule-scope"
            />
          )}
          <FilterMenu
            title={text("Lọc trận đấu", "Filter matches")}
            groups={groups}
            result={text(`${counted} trận`, `${counted} ${total === 1 ? "match" : "matches"}`)}
            onChange={update}
            onReset={clear}
            className={switchable || views.length > 1 ? "tn-schedule-filter" : undefined}
            align={switchable || views.length > 1 ? "end" : "start"}
          />
          <FilterTokens groups={groups} onChange={update} onReset={clear} />
        </div>
      )}
      {onBoard ? (
        board
      ) : byRound ? (
        rounds.part ? (
          <ScheduleRounds
            parts={rounds.parts}
            part={rounds.part}
            onPart={(key) => update("part", key)}
            upcoming={rounds.upcoming}
          />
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
  )
}
