import type { PlayerPeers } from "@aov/community-contracts"
import { standingTold, STEPS, type StandingFigure } from "../lib/standing"
import { useFigures } from "./score-per-game"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./stat-level.css"

/**
 * Whether a number of a player is high or low: five steps with as many lit as it does well among the players of the
 * same lane, and the step in a word. Its tip counts those players, says how the steps are
 * cut and gives the number in the middle.
 */
export function StatLevel({ peers, figure }: { peers: PlayerPeers; figure: StandingFigure }) {
  const { text } = useStreamLocale()
  const { tenths } = useFigures()
  const { step, word, share, label } = standingTold(peers, figure, text)
  const middle = tenths(peers[figure].middle)
  return (
    <Tip
      label={label}
      line={text(
        `Hơn được ${share}% số người, mỗi nấc là 20%. Mức giữa là ${middle}`,
        `Ahead of ${share}% of them, one step for every 20%. The middle is ${middle}`,
      )}
    >
      <span className="stat-level" tabIndex={0}>
        <span className="stat-level-steps" aria-hidden="true">
          {Array.from({ length: STEPS }, (_, index) => (
            <i key={index} data-on={index < step || undefined} />
          ))}
        </span>
        <span className="hub-told">{word}</span>
      </span>
    </Tip>
  )
}
