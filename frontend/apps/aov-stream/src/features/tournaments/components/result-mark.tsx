import { StreamMark } from "../../../components/stream-marks"
import "./result-mark.css"

/**
 * How a team came out of a game, beside its name: the word VICTORY lettered in the gold of the game's own banner for
 * the team that won it, DEFEAT in cold steel for the one that lost it; each says what it means when pointed at or
 * tapped. In a tight place (`compact`) the picture alone: the winged V, or the split shield. Inside a link (`inside`) a
 * press goes on to the link. The place it stands in may size it (--result-mark-size).
 */
export function ResultMark({
  won,
  className,
  compact = false,
  inside = false,
}: {
  won: boolean
  className?: string
  compact?: boolean
  inside?: boolean
}) {
  return (
    <span className={className ? `tn-result-mark ${className}` : "tn-result-mark"}>
      <StreamMark kind={won ? "victory" : "defeat"} look={compact ? "glyph" : undefined} inside={inside} />
    </span>
  )
}
