import type { CompetitionSnapshot } from "@aov/community-contracts"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { CompetitionArt } from "../../../components/competition-art"
import "./competition-mark.css"

/**
 * A competition's mark beside its name in a trail: its circuit's mark, or its logo; one with neither has none, and is
 * its name alone.
 */
export function competitionMark(content: Pick<CompetitionSnapshot, "tournament" | "circuit">) {
  const { logoUrl, logoDarkUrl } = content.tournament
  if (!logoUrl && !logoDarkUrl && !circuitMarkOf(content.circuit?.code)) return undefined
  return (
    <span className="tn-place-mark" aria-hidden="true">
      <CompetitionArt content={content} />
    </span>
  )
}
