import type { CompetitionView } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionStatus } from "../../../lib/competition-model"
import { matchCalendar } from "../../../lib/match-calendar"
import { useEntryState } from "../../../lib/use-entry-state"
import { useNow } from "../../../lib/use-now"
import { DrawBoard, hasDraw } from "./draw-cards"
import { MonthBrief, MonthCalendar } from "./month-calendar"
import "./schedule-head.css"

/**
 * The top of the schedule: the month the competition plays, and beside it the draw that made its pairings. Either
 * one alone takes the whole width; on a phone the draw follows the month. Before play they are the news, so they stand
 * open; once play has begun the stages below are, so they fold into one line of when each stage plays, which opens
 * them in place.
 */
export function ScheduleHead({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const [opened, open] = useEntryState<boolean>("schedule-head", false)
  const month = matchCalendar(view) != null
  const draw = hasDraw(view)
  if (!month && !draw) return null
  const status = competitionStatus(view.content, now)
  const begun = status === "ONGOING" || status === "FINISHED"
  const shown = !begun || opened
  const name =
    month && draw
      ? text("Lịch tháng và bốc thăm", "Month and draw")
      : month
        ? text("Lịch tháng", "Month")
        : text("Bốc thăm", "Draw")
  return (
    <div
      className="tn-sched-head"
      data-both={shown && month && draw ? "" : undefined}
      data-toc={month ? text("Lịch tháng", "Month") : text("Bốc thăm", "Draw")}
    >
      {begun && (
        <div className="tn-sched-brief">
          <div className="tn-sched-when">
            <MonthBrief view={view} />
          </div>
          <button type="button" className="tn-sched-fold" aria-expanded={opened} onClick={() => open(!opened)}>
            <StreamIcon name={month ? "calendar" : "shuffle"} size={16} />
            {opened ? text("Thu gọn", "Show less") : name}
            <StreamIcon name={opened ? "chevronUp" : "chevronDown"} size={14} />
          </button>
        </div>
      )}
      {shown && <MonthCalendar view={view} />}
      {shown && <DrawBoard view={view} />}
    </div>
  )
}
