import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { dayKeyInZone, isCalendarDate } from "@aov/ui/lib/time-zone"
import { playedOrder } from "@aov/community-contracts/match-honours"
import { competitionStatus, isOver } from "./competition-model.ts"
import { playDay } from "./match-days.ts"
import { competitionMatches, matchState, planZone, type CompetitionMatch } from "./match-model.ts"

export type StagePhase = {
  stage: CompetitionStage
  /**
   * The first and the last day of its matches as yyyy-mm-dd, on the calendar where the event is played; a match whose
   * hour is not known yet counts on the day its plan gives.
   */
  startsOn: string | null
  endsOn: string | null
  /** Whether some of its matches have neither an hour nor a day yet, so `endsOn` is only the last day known so far. */
  undated: boolean
  matches: number
  played: number
  state: "DONE" | "NOW" | "NEXT"
}

const decided = (entry: CompetitionMatch) => {
  const state = matchState(entry)
  return state === "FINISHED" || state === "SCORED"
}

/** The stages of a competition that have matches, in the order they are played, with how far each has come. */
export function stagePhases(view: CompetitionView, now = Date.now()): StagePhase[] {
  const { plan } = view.content
  const zone = planZone(plan)
  const entries = competitionMatches([view])
  const over = isOver(competitionStatus(view.content, now))
  return playedOrder(plan.stages, plan.matches).flatMap((stage): StagePhase[] => {
    const own = entries.filter((entry) => entry.match.stageCode === stage.code)
    if (!own.length) return []
    const days = own
      .map((entry) => playDay(entry, zone))
      .filter(isCalendarDate)
      .sort()
    const played = own.filter(decided).length
    const started = played > 0 || (!!days[0] && days[0] <= dayKeyInZone(now, zone))
    return [
      {
        stage,
        startsOn: days[0] ?? null,
        endsOn: days.at(-1) ?? null,
        undated: days.length < own.length,
        matches: own.length,
        played,
        state: over || played === own.length ? "DONE" : started ? "NOW" : "NEXT",
      },
    ]
  })
}

/** How many matches of a competition are decided, out of how many. */
export function competitionProgress(view: CompetitionView) {
  const entries = competitionMatches([view])
  return { played: entries.filter(decided).length, total: entries.length }
}
