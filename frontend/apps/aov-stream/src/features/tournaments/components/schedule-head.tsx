import type { CompetitionView } from "@aov/community-contracts"
import { matchCalendar } from "../../../lib/match-calendar"
import { DrawBoard, hasDraw } from "./draw-cards"
import { MonthCalendar } from "./month-calendar"
import "./schedule-head.css"

/**
 * The top of the schedule: the month the competition plays, and beside it the draw that made its pairings. Either
 * one alone takes the whole width; on a phone the draw follows the month.
 */
export function ScheduleHead({ view }: { view: CompetitionView }) {
  const month = matchCalendar(view) != null
  const draw = hasDraw(view)
  if (!month && !draw) return null
  return (
    <div className="tn-sched-head" data-both={month && draw ? "" : undefined}>
      <MonthCalendar view={view} />
      <DrawBoard view={view} />
    </div>
  )
}
