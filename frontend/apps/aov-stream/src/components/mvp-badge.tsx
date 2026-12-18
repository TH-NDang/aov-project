import type { MatchHonour } from "@aov/community-contracts/match-honours"
import { StreamMark } from "./stream-marks"
import "./mvp-badge.css"

/**
 * The word MVP lettered in gold, which reads at once where a star or a spark had to be learnt; on a hero's face
 * (`compact`) the gold star alone. `label` says whose MVP it is (of a game, of a match), on the mark's panel and to a
 * screen reader. Inside a link or a button (`inside`) a press goes on to it.
 */
export function MvpBadge({
  label,
  className = "",
  compact = false,
  inside = false,
}: {
  label: string
  /** Where the mark stands, set by the sheet of what holds it. */
  className?: string
  compact?: boolean
  inside?: boolean
}) {
  return (
    <StreamMark
      kind="mvp"
      long={label}
      look={compact ? "glyph" : undefined}
      inside={inside}
      className={`hub-mvp ${className}`.trim()}
    />
  )
}

/**
 * The best player of a whole match by the short form of their honour: POTM, the Player of the Match, or FMVP in the
 * final of a competition. Pointed at, focused or tapped, the mark says what the short form stands for and what it
 * means. Inside a link (`inside`) a press goes on to the link.
 */
export function HonourBadge({ honour, inside = false }: { honour: MatchHonour; inside?: boolean }) {
  return <StreamMark kind={honour === "FMVP" ? "fmvp" : "potm"} inside={inside} className="hub-mvp hub-honour" />
}
