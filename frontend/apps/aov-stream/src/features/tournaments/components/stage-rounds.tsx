import { useMemo } from "react"
import { useSearchParams } from "react-router"
import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionMatches, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides, scheduleParts } from "../../../lib/match-schedule"
import { withParam } from "../../../lib/params"
import { openingPart, scheduleRounds } from "../../../lib/schedule-rounds"
import { ScheduleRounds } from "./schedule-rounds"
import "./stage-rounds.css"

/**
 * The matches of one stage by its rounds, as a league's site lists them under its table: a switch between the legs
 * where it is played in legs, then a box for each round, week or match day. A team followed through the standings
 * narrows them to its own matches. The leg shown is kept in the address (`part`), so Back and a link return to it;
 * without one the leg of the match on now or next opens.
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
  const [params, setParams] = useSearchParams()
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
  const upcoming = (entry: CompetitionMatch) => ahead.has(entry.match.key)
  const part = parts.find((item) => item.key === params.get("part")) ?? openingPart(parts, upcoming)
  if (!part) return null
  return (
    <div className="tn-stage-rounds">
      {title && <h3>{text("Lịch theo vòng", "Matches by round")}</h3>}
      <ScheduleRounds
        parts={parts}
        part={part}
        // A leg is not a place to go back to: it takes the place of the one before.
        onPart={(key) => setParams((current) => withParam(current, "part", key), { replace: true })}
        upcoming={upcoming}
      />
    </div>
  )
}
