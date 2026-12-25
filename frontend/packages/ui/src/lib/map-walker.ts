// One soldier on its lane: where it is, how it keeps clear of those beside it and what is in its reach. The march
// itself is in map-march.ts. No React and no DOM.

import { alongPath, type MapPoint, type Side } from "./battle-map.ts"
import type { LaneTower, WaveLane } from "./map-waves.ts"

/** How near two soldiers of a side come to each other. */
const ROOM = 1.5
/** How far they make way for each other beside the middle of the lane, and how fast, in percent of the map. */
const BESIDE = 2.4
const ASIDE = 1.5

export interface Walker {
  id: string
  code: string
  /** How far it has come from its own base, in percent of the map; below 0 it still waits inside. */
  at: number
  /** How far beside the middle of the lane it goes. */
  aside: number
  /** How much of its life it still has, from 0 to 1, and had a moment ago. */
  left: number
  had: number
  /** How long ago it fell. */
  fell: number
  fighting: boolean
  /** The enemy soldier it fights, and the seconds to its next blow. */
  foe: string | null
  wait: number
  /** Which part of the time between two blows passes before its first one, from 0 to 1: were it one for all, two waves
   *  would always fall together. */
  luck: number
  shotBy: LaneTower | null
}

export const lives = ({ left }: Walker) => left > 0
/** Whether it is on the lane, where others see it. */
export const present = (walker: Walker) => lives(walker) && walker.at > 0

/** A number from 0 to 1 that is always the same for the same name, so that a match looks alike each time it is watched. */
export function luckOf(name: string) {
  let hash = 2166136261
  for (const letter of name) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619)
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32
}

export const nearestTo = (at: number, foes: readonly Walker[], length: number) =>
  foes.reduce<{ foe: Walker; off: number } | null>((best, foe) => {
    const off = Math.abs(length - foe.at - at)
    return best && best.off <= off ? best : { foe, off }
  }, null)

/** Which way a point lies from another, in degrees from the way across the map. */
export const wayTo = (from: MapPoint, to: MapPoint) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI

/** Where a soldier stands on the map, and which way the lane leads it. */
export function placeOf(lane: WaveLane, side: Side, { at, aside }: Walker) {
  const { path } = lane.lane
  const share = (side === "BLUE" ? at : lane.length - at) / lane.length
  const here = alongPath(path, share)
  const way = wayTo(here, alongPath(path, share + (side === "BLUE" ? 0.004 : -0.004)))
  const across = ((way + 90) * Math.PI) / 180
  return { x: here.x + Math.cos(across) * aside, y: here.y + Math.sin(across) * aside, way }
}

/** Whether a soldier stands within the ring that a tower or a base shoots in. */
export function inRing(lane: WaveLane, side: Side, walker: Walker, { x, y, reach }: LaneTower) {
  const place = placeOf(lane, side, walker)
  return Math.hypot(place.x - x, place.y - y) <= reach
}

/** Keeps the soldiers of a side from standing in one another, and brings those with room back to the middle. */
export function makeRoom(walkers: readonly Walker[], by: number) {
  const far = ASIDE * by
  for (const walker of walkers) {
    const others = walkers.filter((beside) => beside !== walker && Math.abs(walker.at - beside.at) < ROOM)
    let push = 0
    for (const beside of others) {
      const across = walker.aside - beside.aside
      const lacks = ROOM - Math.hypot(walker.at - beside.at, across)
      if (lacks > 0) push += lacks * (Math.sign(across) || (walker.luck > beside.luck ? 1 : -1))
    }
    if (push) walker.aside = Math.max(-BESIDE, Math.min(BESIDE, walker.aside + Math.max(-far, Math.min(far, push))))
    else if (!walker.fighting) {
      const home = walker.aside - Math.sign(walker.aside) * Math.min(Math.abs(walker.aside), far)
      if (others.every((beside) => Math.hypot(walker.at - beside.at, home - beside.aside) >= ROOM)) walker.aside = home
    }
  }
}
