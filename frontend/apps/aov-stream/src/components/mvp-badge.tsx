import { honourWords, type MatchHonour } from "@aov/community-contracts/match-honours"
import { Abbr } from "./abbr"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./mvp-badge.css"

/**
 * The word MVP on a small gold plate, which reads at once where a star or a spark had to be learnt. `label` says whose
 * MVP it is (of a game, of a match), on the plate's tooltip and to a screen reader.
 */
export function MvpBadge({
  label,
  size = "small",
  className = "",
}: {
  label: string
  size?: "small" | "large"
  /** Where the plate stands, set by the sheet of what holds it. */
  className?: string
}) {
  return (
    <Tip label={label}>
      <span className={`hub-mvp ${className}`.trim()} data-size={size} role="img" aria-label={label}>
        MVP
      </span>
    </Tip>
  )
}

/**
 * The best player of a whole match on the same gold plate, by the short form of their honour: POTM, the Player of the
 * Match, or FMVP in the final of a competition. Pointed at, focused or tapped, the plate says what the short form
 * stands for and what it means, as other short forms do. Inside a link (`inside`) a press goes on to the link.
 */
export function HonourBadge({ honour, inside = false }: { honour: MatchHonour; inside?: boolean }) {
  const { text } = useStreamLocale()
  const { long, more } = honourWords(honour, text)
  return <Abbr short={honour} long={long} more={more} inside={inside} className="hub-mvp hub-honour" />
}
