import { StreamMark } from "../../../components/stream-marks"
import "./victory-mark.css"

/**
 * The mark of the team that won a game: the word VICTORY lettered in the gold of the game's own banner, which says
 * what it means when pointed at or tapped. Inside a link (`inside`) a press goes on to the link. The place it stands
 * in may size it (--victory-size).
 */
export function VictoryMark({ className, inside = false }: { className?: string; inside?: boolean }) {
  return (
    <span className={className ? `tn-victory ${className}` : "tn-victory"}>
      <StreamMark kind="victory" inside={inside} />
    </span>
  )
}
