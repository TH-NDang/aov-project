import { useState, type ReactNode } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionStatus } from "../../../lib/competition-model"
import { matchCalendar } from "../../../lib/match-calendar"
import { useEntryState } from "../../../lib/use-entry-state"
import { useNow } from "../../../lib/use-now"
import { DrawBoard, hasDraw } from "./draw-cards"
import { MonthBrief, MonthCalendar } from "./month-calendar"
import "./schedule-head.css"

/** The filters of the schedule, for the head to hold: the button that opens them, and those in use. */
export type ScheduleTools = { filter: ReactNode; tokens: ReactNode }

/** The filters on a line, with whatever else stands at its end. */
function Tools({ tools, children }: { tools?: ScheduleTools; children?: ReactNode }) {
  if (!tools && !children) return null
  return (
    <div className="tn-sched-tools">
      {tools?.filter}
      {tools?.tokens}
      {children}
    </div>
  )
}

/**
 * The top of the schedule: the month the competition plays, and beside it the draw that made its pairings. Either
 * one alone takes the whole width; on a phone the draw follows the month. Before play they are the news, so they stand
 * open; once play has begun the stages below are, so they fold into one line of when each stage plays, which opens
 * them in place on a wide screen. A phone opens them in a sheet instead: opened in place, a month as tall as the screen
 * pushed the schedule the reader came for out of view. The `tools` of the schedule stand at the end of that line, or on
 * a line of their own under the head.
 */
export function ScheduleHead({ view, tools }: { view: CompetitionView; tools?: ScheduleTools }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const compact = usePageLayout() === "compact"
  const [opened, open] = useEntryState<boolean>("schedule-head", false)
  const [sheet, setSheet] = useState(false)
  const month = matchCalendar(view) != null
  const draw = hasDraw(view)
  if (!month && !draw) return <Tools tools={tools} />
  const status = competitionStatus(view.content, now)
  const begun = status === "ONGOING" || status === "FINISHED"
  const shown = !begun || (opened && !compact)
  const name =
    month && draw
      ? text("Lịch tháng và bốc thăm", "Month and draw")
      : month
        ? text("Lịch tháng", "Month")
        : text("Bốc thăm", "Draw")
  return (
    <>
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
            <Tools tools={tools}>
              {compact ? (
                <button
                  type="button"
                  className="tn-sched-fold"
                  aria-haspopup="dialog"
                  aria-expanded={sheet}
                  onClick={() => setSheet(true)}
                >
                  <StreamIcon name={month ? "calendar" : "shuffle"} size={16} />
                  {name}
                  <StreamIcon name="chevronRight" size={14} />
                </button>
              ) : (
                <button type="button" className="tn-sched-fold" aria-expanded={opened} onClick={() => open(!opened)}>
                  <StreamIcon name={month ? "calendar" : "shuffle"} size={16} />
                  {opened ? text("Thu gọn", "Show less") : name}
                  <StreamIcon name={opened ? "chevronUp" : "chevronDown"} size={14} />
                </button>
              )}
            </Tools>
          </div>
        )}
        {shown && <MonthCalendar view={view} />}
        {shown && <DrawBoard view={view} />}
      </div>
      {!begun && <Tools tools={tools} />}
      {compact && begun && (
        <PublicDrawer open={sheet} onOpenChange={setSheet}>
          <PublicDrawerContent title={name}>
            <div className="tn-sched-sheet">
              <MonthCalendar view={view} />
              <DrawBoard view={view} />
            </div>
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </>
  )
}
