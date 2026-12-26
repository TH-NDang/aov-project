// Where the soldiers of a battlefield map fight, read off their own march, so that a mark on the map stands where they
// are seen to fight and not where a rule says they should. No React and no DOM.

import { alongPath, type MapPoint, type Side } from "./battle-map.ts"
import { foremost, marchTo, type Battlefield, type Reckoned } from "./map-march.ts"
import { departures, guardOf, opened, type LaneTower, type WaveLane } from "./map-waves.ts"

/** A place on a lane. */
export interface LanePlace extends MapPoint {
  /** How far along the lane, in percent of the map from the blue end. */
  at: number
}

/** What happens in a lane for as long as it stays the way it is. */
export interface LaneFight {
  lane: WaveLane
  /** The side that pushes, or null when neither does. */
  ahead: Side | null
  /** Where waves fight each other: the place deepest in the land of who is pushed first, or one when nobody pushes. */
  meets: readonly LanePlace[]
  /** How far those who push come, or the middle of the lane. */
  comes: LanePlace
  /** The tower or the base they come up to. */
  guard: LaneTower | null
  /** Whether waves fight within its range, and whether it shoots at any who push. */
  under: boolean
  shot: boolean
}

/** How far apart two fights are that a reader tells from each other, in percent of the map. */
const APART = 8
/** How long a lane is watched, in seconds, for two waves from any time of the match on, and how often. */
const WATCHED = 66
const LOOK = 0.5
/** How much of the time of the longest fight another one must last to be told of. */
const WORTH = 0.3

const other = (side: Side): Side => (side === "BLUE" ? "RED" : "BLUE")

/** Places that lie near each other as one, which counts by how often each was seen. */
function gathered(seen: readonly number[]) {
  const places: { at: number; times: number }[] = []
  for (const at of [...seen].sort((a, b) => a - b)) {
    const last = places.at(-1)
    if (last && at - last.at < APART) last.at += (at - last.at) / ++last.times
    else places.push({ at, times: 1 })
  }
  const longest = Math.max(...places.map(({ times }) => times))
  return places.filter(({ times }) => times >= longest * WORTH).map(({ at }) => at)
}

/** The middle one of the places where a fight was seen, or none without a fight. */
function middleOf(seen: readonly number[]) {
  const at = [...seen].sort((a, b) => a - b)[seen.length >> 1]
  return at == null ? [] : [at]
}

/** The lanes at every moment they are watched, all at once: what falls in one lane also changes the waves of the others. */
function watched(field: Battlefield, start: number): Reckoned[] {
  const marches = [marchTo(field, start)]
  for (let time = start + LOOK; time <= start + WATCHED; time += LOOK)
    marches.push(marchTo(field, time, marches.at(-1)))
  return marches
}

/**
 * What the soldiers do in every lane from the last wave before a time of the match on. A pushed lane can have two
 * places: who is left of a wave holds the enemy's next one far down the lane, and once that has got through, it meets
 * the wave behind near the middle. Where nobody pushes, one fight wanders to and fro, and the middle of its way is told.
 */
export function fightsAt(field: Battlefield, seconds: number): LaneFight[] {
  const { fallen, clearers } = field
  const marches = watched(field, departures(field.content, seconds, 1)[0] ?? 0)
  return field.lanes.map((lane) => {
    const strong = (["BLUE", "RED"] as const).filter((side) => opened(lane, other(side), fallen))
    const ahead = clearers?.get(lane.lane.code) ?? (strong.length === 1 ? strong[0]! : null)
    const guard = ahead && guardOf(lane, other(ahead), fallen)
    const deeper = (a: number, b: number) => (ahead === "RED" ? a - b : b - a)
    const place = (at: number): LanePlace => ({ at, ...alongPath(lane.lane.path, at / lane.length) })

    const [seen, reached] = [[] as number[], [] as number[]]
    let shot = false
    for (const march of marches) {
      const { BLUE: blue, RED: red, fight, shot: hit } = foremost(march, lane)
      if (fight && blue != null && red != null) seen.push((blue + red) / 2)
      const first = ahead === "RED" ? red : blue
      if (ahead && first != null) reached.push(first)
      if (ahead && hit[ahead]) shot = true
    }
    const places = ahead ? gathered(seen).sort(deeper) : middleOf(seen)
    // Soldiers who set out into a siege fight at their own door, which `comes` tells already.
    const outside = places.filter(
      (at) => guard?.object.glyph === "TOWER" || !guard || Math.abs(guard.at - at) > guard.reach,
    )
    const meets = outside.length ? outside : places
    const comes = [...reached].sort(deeper)[0] ?? lane.length / 2
    const under = !!guard && meets.length > 0 && meets[0]! >= guard.covers[0] && meets[0]! <= guard.covers[1]
    return { lane, ahead, meets: meets.map(place), comes: place(comes), guard, under, shot }
  })
}
