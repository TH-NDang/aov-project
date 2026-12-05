import { useMemo } from "react"
import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionMatches, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides, scheduleParts } from "../../../lib/match-schedule"
import { scheduleRounds } from "../../../lib/schedule-rounds"
import { ScheduleRounds } from "./schedule-rounds"
import { stageAnchor } from "./standings-anchors"
import "./stage-rounds.css"

/**
 * The matches of one stage by its rounds, as a league's site lists them under its table: a box for each round, week or
 * match day in one row that slides, the second leg following the first. A team followed through the standings
 * narrows them to its own matches.
 */
export function StageRounds({
  view,
  stage,
  followed,
  title = true,
}: {
  view: CompetitionView
  stage: CompetitionStage
  followed: string | null
  /** Whether it names itself: under a table it does, as a stage's only content it needs not. */
  title?: boolean
}) {
  const { text } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const entries = useMemo(
    () => competitionMatches([view]).filter((entry) => entry.match.stageCode === stage.code),
    [view, stage.code],
  )
  const ahead = useMemo(() => new Set(scheduleParts(entries).upcoming.map(({ match }) => match.key)), [entries])
  const parts = useMemo(
    () =>
      scheduleRounds(
        entries,
        timeZone,
        followed ? (entry: CompetitionMatch) => matchSides(entry).some((side) => side.teamId === followed) : undefined,
      ),
    [entries, timeZone, followed],
  )
  if (!parts.length) return null
  return (
    <div
      // Standing alone it is the stage, named by it so the head's stage and the ways of the tables can open it.
      id={title ? undefined : stageAnchor(stage.code)}
      tabIndex={title ? undefined : -1}
      className="tn-stage-rounds"
      data-toc={title ? text("Lịch theo vòng", "Matches by round") : undefined}
      data-toc-level="2"
    >
      <ScheduleRounds
        parts={parts}
        upcoming={(entry) => ahead.has(entry.match.key)}
        title={title && <h3 className="tn-stage-rounds-title">{text("Lịch theo vòng", "Matches by round")}</h3>}
      />
    </div>
  )
}
