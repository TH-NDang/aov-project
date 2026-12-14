import type { CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { seasonStages } from "../../../lib/club-model"
import { stageName } from "../../../lib/match-labels"
import type { TeamRecord } from "../../../lib/team-draft-model"
import { GameCells } from "./game-marks"
import "./club-stages.css"

/** How thick the bar of a stage is in a line of the list, and in the head of a team. */
const HEIGHT = { row: 10, head: 12 }

/**
 * A season stage by stage, one line each: the stage's name, its games won and lost as one bar of two parts, and the
 * figures. A bar is as long as the stage's share of `most` games, so that seasons compare from line to line. A season
 * of one stage in a line of the list shows its bar alone, the figures standing by the team already.
 */
export function ClubStages({
  view,
  record,
  most,
  size = "row",
}: {
  view: CompetitionView
  record: TeamRecord
  /** The games of the longest season the bars are measured against. */
  most: number
  size?: "row" | "head"
}) {
  const { text } = useStreamLocale()
  const stages = seasonStages(record)
  const named = stages.length > 1
  const scored = named || size === "head"
  return (
    <span className="tn-club-stages" data-size={size} data-named={named || undefined} data-scored={scored || undefined}>
      {stages.map(({ code, wins, losses }, index) => {
        const stage = view.content.plan.stages.find((item) => item.code === code)
        return (
          <span key={index} className="tn-club-stage">
            {named && (
              <span className="tn-club-stage-name">{stage ? stageName(stage.name) : text("Khác", "Other")}</span>
            )}
            <span className="tn-club-stage-bar" aria-hidden="true">
              <GameCells wins={wins} losses={losses} unit={0} whole={most} height={HEIGHT[size]} />
            </span>
            {scored && (
              <span className="tn-club-stage-score">
                <b>{wins}</b>–{losses}
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}
