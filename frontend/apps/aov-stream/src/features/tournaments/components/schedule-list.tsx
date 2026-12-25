import type { ReactNode } from "react"
import { Link } from "react-router"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { MoreRows } from "../../../components/more-rows"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { CompetitionArt } from "../../../components/competition-art"
import type { CompetitionMatch } from "../../../lib/match-model"
import {
  dayHeading,
  scheduleGroups,
  undecidedMatches,
  unpairedOnDay,
  type ScheduleGroup,
  type ScheduleScope,
} from "../../../lib/match-schedule"
import { stageName } from "../../../lib/match-labels"
import { shortCompetitionName } from "../../../lib/season-name"
import { useKeptRows } from "../../../lib/use-kept-rows"
import { useNow } from "../../../lib/use-now"
import { MatchRow, matchStatus } from "./match-row"
import { Tip } from "../../../components/stream-tip"

/** Matches shown before the reader scrolls for more. */
const STEP = 40

/** The day a schedule is narrowed to, said in words with the way out beside it. */
export function ScheduleNote({ day, onClear }: { day: string | null; onClear: () => void }) {
  const { text } = useStreamLocale()
  if (!day) return null
  return (
    <p className="tn-schedule-note">
      <span>{text(`Đang xem ${day}.`, `Showing ${day}.`)}</span>
      <button type="button" onClick={onClear}>
        {text("Xem tất cả", "See all")}
      </button>
    </p>
  )
}

type Part = "upcoming" | "results"
const PART_TITLES: Record<Part, readonly [string, string]> = {
  upcoming: ["Lịch đấu", "Schedule"],
  results: ["Kết quả", "Results"],
}

function DayTitle({ group, part, timeZone, now }: { group: ScheduleGroup; part: Part; timeZone: string; now: number }) {
  const { text, languageTag } = useStreamLocale()
  if (group.key === "live")
    return (
      <h3 className="tn-day-title">
        <span className="tn-live">{text("Đang diễn ra", "Live")}</span>
      </h3>
    )
  if (group.at == null)
    return (
      <h3 className="tn-day-title">
        {part === "upcoming" ? text("Chờ xếp lịch", "To be scheduled") : text("Chưa rõ ngày", "Unknown date")}
      </h3>
    )
  const { near, date } = dayHeading(group.at, timeZone, now, languageTag)
  return (
    <h3 className="tn-day-title">
      {near && <b>{near}</b>}
      <span>{date}</span>
    </h3>
  )
}

/**
 * Matches already in reading order, under a heading for each day of the reader's zone. `part` says which side of
 * now they are on, which names the group of matches without a date. `roundOf` is what a row says of its round, where a
 * heading over the matches says some of it already; a list whose rows are left with nothing to say has no column for it.
 */
export function ScheduleDays({
  entries,
  part,
  competition = false,
  roundOf,
}: {
  entries: CompetitionMatch[]
  part: Part
  competition?: boolean
  roundOf?: (entry: CompetitionMatch) => string | null
}) {
  const timeZone = useUserTimeZone()
  const now = useNow()
  const bare =
    !competition && !!roundOf && entries.every((entry) => !roundOf(entry) && matchStatus(entry, now) !== "PENDING")
  return scheduleGroups(entries, timeZone, now).map((group) => {
    const { undecided, rest } = unpairedOnDay(group.items, competition ? "competition" : "stage")
    return (
      <div className="tn-day" key={group.key}>
        <DayTitle group={group} part={part} timeZone={timeZone} now={now} />
        <div className="tn-fixtures">
          {rest.map((entry) => (
            <MatchRow
              key={`${entry.competition.id}:${entry.match.key}`}
              entry={entry}
              competition={competition}
              round={roundOf?.(entry)}
              bare={bare}
              glance
            />
          ))}
          {undecided.map(({ entry, count }) =>
            competition ? (
              <UndecidedRow key={entry.competition.id} entry={entry} count={count} unpaired />
            ) : (
              <UndecidedStage key={entry.match.stageCode} entry={entry} count={count} unpaired />
            ),
          )}
        </div>
      </div>
    )
  })
}

/** A count of open matches; `unpaired` when they have their day and wait only for their teams. */
type Undecided = { entry: CompetitionMatch; count: number; unpaired?: boolean }

/**
 * Matches that name neither a team nor a day, under a heading of their own: a line for each competition in a list of
 * several, a line for each stage in the schedule of one.
 */
function Undecided({ matches, competition }: { matches: Undecided[]; competition: boolean }) {
  const { text } = useStreamLocale()
  if (!matches.length) return null
  return (
    <div className="tn-day">
      <h3 className="tn-day-title">{text("Chờ xếp đội và giờ đấu", "Waiting for teams and times")}</h3>
      <div className="tn-fixtures">
        {matches.map(({ entry, count }) =>
          competition ? (
            <UndecidedRow key={entry.competition.id} entry={entry} count={count} />
          ) : (
            <UndecidedStage key={entry.match.stageCode} entry={entry} count={count} />
          ),
        )}
      </div>
    </div>
  )
}

const counted = (count: number, text: (vi: string, en: string) => string, unpaired = false) =>
  unpaired
    ? text(`${count} trận chờ xếp cặp`, `${count} ${count === 1 ? "match" : "matches"} to be paired`)
    : text(`${count} trận`, `${count} ${count === 1 ? "match" : "matches"}`)

/** The matches of a competition whose teams and days are still open, as one line that opens its schedule. */
function UndecidedRow({ entry, count, unpaired }: Undecided) {
  const { text, eventName } = useStreamLocale()
  const { tournament } = entry.competition.content
  return (
    <Link className="tn-fixture-undecided" to={`/competitions/${entry.competition.id}?tab=matches`}>
      <CompetitionArt content={entry.competition.content} />
      <Tip label={tournament.name} cut>
        <strong>{eventName(shortCompetitionName(entry.competition))}</strong>
      </Tip>
      <span>{counted(count, text, unpaired)}</span>
      <StreamIcon name="chevronRight" size={16} />
    </Link>
  )
}

/** The open matches of one stage as one line, which opens the stage's bracket or rounds where they are drawn. */
function UndecidedStage({ entry, count, unpaired }: Undecided) {
  const { text } = useStreamLocale()
  const stage = entry.competition.content.plan.stages.find(({ code }) => code === entry.match.stageCode)
  return (
    <Link className="tn-fixture-undecided" to="?tab=matches&view=board">
      <StreamIcon name="bracket" size={18} />
      <strong>{stage ? stageName(stage.name) : text("Trận chưa xếp", "Matches to come")}</strong>
      <span>{counted(count, text, unpaired)}</span>
      <StreamIcon name="chevronRight" size={16} />
    </Link>
  )
}

/**
 * A schedule in reading order: what is on now and what comes next, then what was played from the newest back. Days
 * of the reader's zone are the headings and more rows come as the reader scrolls. `scope` keeps one part only;
 * `listKey` names the filters in use, so a change starts again from the first rows.
 */
export function ScheduleList({
  upcoming,
  results,
  scope,
  competition = false,
  listKey,
  empty,
}: {
  upcoming: CompetitionMatch[]
  results: CompetitionMatch[]
  scope: ScheduleScope
  /** Names the competition on each row, for a list that mixes several. */
  competition?: boolean
  listKey: string
  empty: ReactNode
}) {
  const { text, languageTag } = useStreamLocale()
  // Matches that name nobody and no day are one line for each competition, or for each stage of one competition.
  const open = undecidedMatches(upcoming, competition ? "competition" : "stage")
  const ahead = scope === "results" ? [] : open.rest
  const undecided = scope === "results" ? [] : open.undecided
  const played = scope === "upcoming" ? [] : results
  const { rows, loader } = useKeptRows([...ahead, ...played], `${listKey}:${scope}`, STEP)
  if (!ahead.length && !undecided.length && !played.length) return <>{empty}</>
  const parts: [Part, number, CompetitionMatch[]][] = [
    ["upcoming", scope === "results" ? 0 : upcoming.length, rows.slice(0, ahead.length)],
    ["results", played.length, rows.slice(ahead.length)],
  ]
  return (
    <div className="tn-schedule">
      {parts.map(
        ([part, total, shown]) =>
          (shown.length > 0 || (part === "upcoming" && undecided.length > 0)) && (
            <section className="tn-schedule-part" key={part} aria-labelledby={`schedule-${part}`}>
              <div className="tn-heading" data-flush="">
                <h2 id={`schedule-${part}`}>
                  {text(...PART_TITLES[part])}{" "}
                  <small>
                    {text(
                      `${total.toLocaleString(languageTag)} trận`,
                      `${total.toLocaleString(languageTag)} ${total === 1 ? "match" : "matches"}`,
                    )}
                  </small>
                </h2>
              </div>
              <ScheduleDays entries={shown} part={part} competition={competition} />
              {part === "upcoming" && shown.length === ahead.length && (
                <Undecided matches={undecided} competition={competition} />
              )}
            </section>
          ),
      )}
      <InfiniteScroll
        query={loader}
        placeholder={<MoreRows count={3} height={64} />}
        label={text("Đang tải thêm trận đấu", "Loading more matches")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </div>
  )
}

/**
 * What a schedule says when nothing is left to show. When filters caused it, `onClear` offers the way back to
 * everything; a page that already shows its own "clear filters" beside the controls leaves it out.
 */
export function ScheduleEmpty({ filtered, onClear }: { filtered: boolean; onClear?: () => void }) {
  const { text } = useStreamLocale()
  return (
    <div className="hub-state">
      <h2>
        {filtered
          ? text("Không có trận phù hợp", "No matching matches")
          : text("Chưa có lịch thi đấu", "No schedule yet")}
      </h2>
      <p>
        {filtered
          ? text("Không trận nào khớp với bộ lọc đang chọn.", "No match fits the chosen filters.")
          : text(
              "Lịch và kết quả sẽ xuất hiện tại đây khi được công bố.",
              "The schedule and results will appear here once they are published.",
            )}
      </p>
      {filtered && onClear && (
        <button type="button" className="cp-button" onClick={onClear}>
          {text("Xóa bộ lọc", "Clear filters")}
        </button>
      )}
    </div>
  )
}
