import { StreamMark } from "../../../components/stream-marks"
import "./victory-mark.css"

/**
 * The mark of the team that won a game: the word VICTORY lettered in the gold of the game's own banner, which says
 * what it means when pointed at or tapped; in a tight place (`compact`) the winged V alone. Inside a link (`inside`) a
 * press goes on to the link. The place it stands in may size it (--victory-size).
 */
export function VictoryMark({
  className,
  compact = false,
  inside = false,
}: {
  className?: string
  compact?: boolean
  inside?: boolean
}) {
  return (
    <span className={className ? `tn-victory ${className}` : "tn-victory"}>
      <StreamMark kind="victory" look={compact ? "glyph" : undefined} inside={inside} />
    </span>
  )
}
