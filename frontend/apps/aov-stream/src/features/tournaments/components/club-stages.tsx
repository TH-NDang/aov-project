import type { CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { seasonStages } from "../../../lib/club-model"
import { gamesText } from "../../../lib/feed-words"
import { stageName } from "../../../lib/match-labels"
import type { TeamRecord } from "../../../lib/team-draft-model"
import { GameCells } from "./game-marks"
import "./club-stages.css"

/** How thick the bar of a stage is: room for the numbers written on it. */
const HEIGHT = 18

/**
 * A team's season stage by stage, one line each: the stage's name, then its games won and lost as one bar of two
 * parts with each number on its part, which says what it counts when pointed at. A bar is as long as the stage's share
 * of `most` games, so that the lines of a list compare.
 */
export function ClubStages({
  view,
  record,
  most,
  named: listNamed = false,
}: {
  view: CompetitionView
  record: TeamRecord
  /** The games the bars are measured against. */
  most: number
  /** Names the stage even of a season of one, where the other lines of a list name theirs, so the bars start alike. */
  named?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const stages = seasonStages(record)
  const named = listNamed || stages.length > 1
  return (
    <span className="tn-club-stages" data-named={named || undefined}>
      {stages.map(({ code, wins, losses }, index) => {
        const stage = view.content.plan.stages.find((item) => item.code === code)
        const name = stage ? stageName(stage.name) : text("Khác", "Other")
        const won = gamesText(wins, text, languageTag)
        const lost = gamesText(losses, text, languageTag)
        return (
          <span key={index} className="tn-club-stage">
            {named && <span className="tn-club-stage-name">{name}</span>}
            <span className="tn-club-stage-bar">
              <GameCells
                wins={wins}
                losses={losses}
                unit={0}
                whole={most}
                height={HEIGHT}
                told={{
                  won: text(`${name}: thắng ${won}`, `${name}: won ${won}`),
                  lost: text(`${name}: thua ${lost}`, `${name}: lost ${lost}`),
                }}
              />
            </span>
          </span>
        )
      })}
    </span>
  )
}
