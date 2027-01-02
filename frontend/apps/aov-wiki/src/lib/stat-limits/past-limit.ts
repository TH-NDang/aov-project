/**
 * The heroes whose kit still uses a stat past its cap, as tried in the game on 2027-01-02: the critical chance of Elsu
 * past 100% keeps turning into attack damage, that of Quillen into critical damage.
 */
const PAST_LIMIT: Readonly<Record<string, readonly string[]>> = {
  elsu: ["CRITICAL_CHANCE"],
  quillen: ["CRITICAL_CHANCE"],
}

/** The stats of a hero that no cap stops, by their key in the shared stat list. */
export const statsPastLimit = (hero: string): readonly string[] => PAST_LIMIT[hero] ?? []
