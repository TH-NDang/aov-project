// What of a battlefield map is there at a time of the match, by the towers that have fallen. No React and no DOM.

import type { Marker, Standing } from "./battle-map.ts"
import type { WaveLane } from "./map-waves.ts"

/**
 * Whether something is at its place at a time of the match: it has come and has not left for good. What the game never
 * makes wait is always there.
 */
export function hasCome(
  { object, spot }: Pick<Marker, "object" | "spot">,
  seconds: number,
  lanes: readonly WaveLane[],
  fallen: ReadonlySet<string>,
): boolean {
  if (object.glyph === "EYE") {
    // A side gets its eyes for the front tower it has lost in the middle lane.
    const middle = lanes.find((lane) => lane.middle)
    const front = spot.side && middle?.towers[spot.side][0]
    return !!front && fallen.has(front.ref)
  }
  return (object.firstSpawn?.seconds ?? 0) <= seconds && seconds < (object.leaves?.seconds ?? Infinity)
}

/** The big monsters that have come by a time of the match, without those the board shows ahead of their time. */
export const comeBy = (standings: readonly Standing[], seconds: number) =>
  standings.filter(({ forms }) => forms.some((form) => (form.firstSpawn?.seconds ?? 0) <= seconds))
