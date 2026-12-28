import type { CompetitionSnapshot } from "@aov/community-contracts"
import { eventMarkOf } from "@aov/ui/lib/circuit-marks"

/** What of a competition its picture is found by. */
export type EventArtContent = Pick<CompetitionSnapshot, "tournament" | "circuit">

/** The mark drawn for a competition: its circuit's, or its own where it belongs to no circuit. */
export const competitionMarkOf = ({ tournament, circuit }: EventArtContent) =>
  eventMarkOf(circuit?.code, tournament.code)

/** Whether a competition has a picture to stand beside its name: a mark, or a logo of its own. */
export const hasCompetitionArt = (content: EventArtContent) =>
  !!(content.tournament.logoUrl || content.tournament.logoDarkUrl || competitionMarkOf(content))
