// What the soldiers of a battlefield map take from its towers and bases, lane by lane, and what a base wins back. The
// march itself is in map-march.ts. No React and no DOM.

import type { Side } from "./battle-map.ts"
import { MENDS } from "./map-strength.ts"
import type { LaneTower, WaveLane } from "./map-waves.ts"

/** What the soldiers of one lane have taken from a tower or a base, in whole lives, how much of that only a moment ago,
 *  and when their last blow fell. */
export interface Worn {
  all: number
  lately: number
  at: number
}

/** A tower or a base in a siege, and how much of its life it still has and had a moment ago, from 0 to 1. */
export interface Besieged {
  tower: LaneTower
  left: number
  had: number
}

/** What a siege needs to know of a lane that has been reckoned. */
interface LaneAt extends Record<Side, readonly { shotBy: LaneTower | null }[]> {
  time: number
  worn: Map<string, Worn>
}
type Lanes = ReadonlyMap<string, LaneAt>

const SIDES: readonly Side[] = ["BLUE", "RED"]
const other = (side: Side): Side => (side === "BLUE" ? "RED" : "BLUE")

/** Takes a blow, in whole lives, from a tower or a base at a time of the match. */
export function wear(worn: Map<string, Worn>, { ref }: LaneTower, blow: number, at: number) {
  const { all, lately } = worn.get(ref) ?? { all: 0, lately: 0 }
  worn.set(ref, { all: all + blow, lately: lately + blow, at })
}

/**
 * Gives a base back some of its life once no soldier of any lane has struck it for a while. Whatever the lanes took from
 * it counts as one, since their last moment `from`. A tower wins nothing back.
 */
export function mend(lanes: readonly WaveLane[], march: Lanes, seconds: number, from?: Lanes) {
  const bases = new Set(lanes.flatMap(({ bases }) => SIDES.flatMap((side) => bases[side]?.ref ?? [])))
  for (const ref of bases) {
    const taken = [...march.values()].flatMap(({ worn }) => (worn.has(ref) ? { worn, own: worn.get(ref)! } : []))
    const since = Math.max(
      ...taken.map(({ own }) => own.at + MENDS.after),
      ...[...(from?.values() ?? [])].map(({ time }) => (time <= seconds ? time : 0)),
    )
    let back = Math.max(0, seconds - since) * MENDS.each
    for (const { worn, own } of taken) {
      const part = Math.min(back, own.all)
      back -= part
      own.all -= part
      if (own.all <= 0) worn.delete(ref)
    }
  }
}

/**
 * The towers and the bases still standing that soldiers have worn or that shoot at some, each once however many lanes
 * lead to it. One with nothing left is about to fall.
 */
export function besiegedOf(
  { lanes, fallen }: { lanes: readonly WaveLane[]; fallen: ReadonlySet<string> },
  march: Lanes,
): Besieged[] {
  const all = new Map<string, Besieged>()
  for (const lane of lanes) {
    const state = march.get(lane.lane.code)
    for (const side of SIDES)
      for (const tower of [...lane.towers[side], lane.bases[side]]) {
        if (!state || !tower || fallen.has(tower.ref)) continue
        const worn = state.worn.get(tower.ref)
        if (!worn && !state[other(side)].some(({ shotBy }) => shotBy?.ref === tower.ref)) continue
        const { left, had } = all.get(tower.ref) ?? { left: 1, had: 1 }
        const now = Math.max(0, left - (worn?.all ?? 0))
        // Of a base that several lanes wear, each adds what it took a moment ago.
        all.set(tower.ref, { tower, left: now, had: Math.min(1, now + (had - left) + (worn?.lately ?? 0)) })
      }
  }
  return [...all.values()]
}
