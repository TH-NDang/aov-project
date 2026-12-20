import type { ReactNode } from "react"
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

/**
 * A team's logo with the picture of how it came out of a game on its outer side, for a row of games where each game
 * shows both teams: the side that lost steps back. `side` says which end of the row the team stands at, so the two
 * pictures face outwards as the teams do on the board above. The row says the result in words, so screen readers skip
 * the face; a press goes on to the link or the tab it stands in.
 */
export function ResultFace({ logo, won, side }: { logo: ReactNode; won: boolean; side: "a" | "b" }) {
  return (
    <span className="tn-result-face" data-side={side} data-lost={!won || undefined} aria-hidden="true">
      {logo}
      <ResultMark won={won} className="tn-result-face-mark" compact inside />
    </span>
  )
}
