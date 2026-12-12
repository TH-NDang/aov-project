import { queryOptions } from "@tanstack/react-query"
import type { PassSeasonRow } from "./battle-pass-seasons"

/** The battle pass whose levels gave a skin, and the level that gave it, as the season lists say. */
export interface PassReward {
  pass: number
  level: number
}

/**
 * The skins the passes gave by level, by Wiki skin key. Picks and the wheel are left out: a skin offered there was a
 * skin of the shop or of an earlier pass, not the pass's own. A skin two passes gave keeps the first.
 */
export function passRewardIndex(seasons: readonly PassSeasonRow[]): ReadonlyMap<string, PassReward> {
  const index = new Map<string, PassReward>()
  for (const row of [...seasons].sort((a, b) => a.number - b.number)) {
    for (const [level, reference] of row.rewards) {
      // A hero (`hero:<code>`) or a skin the Wiki lacks (`<hero>|<name>`) has no page of skins to show it on.
      if (reference.includes(":") || reference.includes("|") || index.has(reference)) continue
      index.set(reference, { pass: row.number, level })
    }
  }
  return index
}

/** Every query key of pass rewards. */
export const passRewardKeys = {
  index: ["wiki", "pass-rewards"] as const,
}

/**
 * The index for the skin views. The season lists are a large module that only the battle pass page loads with it;
 * elsewhere they come as a file of their own once a skin is on screen, so the pages around skins never wait for them.
 */
export function passRewardsQuery() {
  return queryOptions({
    queryKey: passRewardKeys.index,
    queryFn: async () => passRewardIndex((await import("./battle-pass-seasons")).PASS_SEASONS),
    staleTime: Infinity,
    gcTime: Infinity,
  })
}
