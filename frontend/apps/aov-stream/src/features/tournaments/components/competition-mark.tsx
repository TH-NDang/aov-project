import { CompetitionArt } from "../../../components/competition-art"
import { hasCompetitionArt, type EventArtContent } from "../../../lib/event-mark"
import "./competition-mark.css"

/**
 * A competition's mark beside its name in a trail: the mark drawn for it, or its logo; one with neither has none, and is
 * its name alone.
 */
export function competitionMark(content: EventArtContent) {
  if (!hasCompetitionArt(content)) return undefined
  return (
    <span className="tn-place-mark" aria-hidden="true">
      <CompetitionArt content={content} />
    </span>
  )
}
