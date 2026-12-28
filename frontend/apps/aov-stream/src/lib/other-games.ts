import type { CompetitionView, OtherGame } from "@aov/community-contracts"
import type { CircuitMarkId } from "@aov/ui/lib/circuit-marks"

/**
 * The games other than Arena of Valor whose tournaments the site keeps (ADR-098). The mark of the Honor of Kings World
 * Cup is the emblem of its game.
 */
export const OTHER_GAMES: Record<OtherGame, { name: string; short: string; mark: CircuitMarkId }> = {
  HONOR_OF_KINGS: { name: "Honor of Kings", short: "HoK", mark: "kwc" },
}

/** The other game a competition is of as a search may write it, none for one of Arena of Valor. */
export function gameNames({ content: { tournament } }: CompetitionView): string[] {
  const game = tournament.game && OTHER_GAMES[tournament.game]
  return game ? [game.name, game.short] : []
}
