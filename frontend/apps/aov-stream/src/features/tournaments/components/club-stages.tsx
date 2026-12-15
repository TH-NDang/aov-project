import type { CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { seasonStages } from "../../../lib/club-model"
import { stageName } from "../../../lib/match-labels"
import type { TeamRecord } from "../../../lib/team-draft-model"
import { GameCells } from "./game-marks"
import "./club-stages.css"

/** How thick the bar of a stage is. */
const HEIGHT = 12

/**
 * A team's season stage by stage, in the head of its page, one line each: the stage's name, its games won and lost as
 * one bar of two parts, and the figures. A bar is as long as the stage's share of `most` games.
 */
export function ClubStages({
  view,
  record,
  most,
}: {
  view: CompetitionView
  record: TeamRecord
  /** The games the bars are measured against. */
  most: number
}) {
  const { text } = useStreamLocale()
  const stages = seasonStages(record)
  const named = stages.length > 1
  return (
    <span className="tn-club-stages" data-named={named || undefined}>
      {stages.map(({ code, wins, losses }, index) => {
        const stage = view.content.plan.stages.find((item) => item.code === code)
        return (
          <span key={index} className="tn-club-stage">
            {named && (
              <span className="tn-club-stage-name">{stage ? stageName(stage.name) : text("Khác", "Other")}</span>
            )}
            <span className="tn-club-stage-bar" aria-hidden="true">
              <GameCells wins={wins} losses={losses} unit={0} whole={most} height={HEIGHT} />
            </span>
            <span className="tn-club-stage-score">
              <b>{wins}</b>–{losses}
            </span>
          </span>
        )
      })}
    </span>
  )
}
