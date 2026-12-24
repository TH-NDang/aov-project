// What a side sees of a battlefield map: the light around its buildings, its soldiers and its heroes, and the bushes
// nobody of it stands in. No React and no DOM.

import { inside, refOf, terrainOf, type MapContent, type MapPoint, type Side } from "./battle-map.ts"
import type { Soldier } from "./map-march.ts"

/** How far each of them sees, in percent of the map, measured on pictures of the training mode (24/12/2026). */
export const REACH = { hero: 12.2, soldier: 12, tower: 9.1, base: 32 } as const
/** How wide the edge between light and dark is. Walls keep nothing from sight. */
const EDGE = 2.8

/** How much of the light a bush keeps while nobody of the side stands in it: the ground shows, who hides there does not. */
const HIDDEN = 0.45

/** A hero the reader has put on the map. */
export interface Statue extends MapPoint {
  hero: string
  side: Side
}

/** Something that sees, and how far. */
export interface Seer extends MapPoint {
  reach: number
}

/** The side whose sight is asked for and what it has on the map. */
export interface Watch {
  content: Pick<MapContent, "objects" | "terrain">
  side: Side
  /** The places whose building has fallen. */
  fallen: ReadonlySet<string>
  statues: readonly Statue[]
}

/** The square the light is worked out on: how many cells a side, and how far it runs past the map. */
export const CELLS = 288
export const PAST = 10
const CELL = (100 + 2 * PAST) / CELLS

/** The buildings of a side that see: a fallen tower does not. */
export function posts({ content, side, fallen }: Omit<Watch, "statues">): Seer[] {
  return content.objects.flatMap(({ code, glyph, positions }) => {
    const reach = glyph === "BASE" ? REACH.base : glyph === "TOWER" ? REACH.tower : 0
    if (!reach) return []
    return positions
      .filter((spot) => spot.side === side && !fallen.has(refOf(code, spot.key)))
      .map(({ x, y }) => ({ x, y, reach }))
  })
}

const isThere = ({ shown }: Soldier) => shown > 0.5

/** Everyone of a side who sees, with the soldiers on their way. */
export const seersOf = (watch: Watch, soldiers: readonly Soldier[]): Seer[] => [
  ...posts(watch),
  ...watch.statues.filter(({ side }) => side === watch.side).map(({ x, y }) => ({ x, y, reach: REACH.hero })),
  ...soldiers
    .filter((soldier) => soldier.side === watch.side && isThere(soldier))
    .map(({ x, y }) => ({ x, y, reach: REACH.soldier })),
]

/** How well one of them sees a place so far away, from 0 to 1. */
function lightAt(reach: number, away: number) {
  const share = Math.min(1, Math.max(0, (reach + EDGE / 2 - away) / EDGE))
  return share * share * (3 - 2 * share)
}

/** The bushes with nobody of the side in them, whose inside it cannot see. */
export function blindBushes({ content, side, statues }: Watch, soldiers: readonly Soldier[]) {
  const own = [...statues, ...soldiers.filter(isThere)].filter((one) => one.side === side)
  return terrainOf(content, "BUSH")
    .map(({ outline }) => outline)
    .filter((outline) => !own.some((one) => inside(one, outline)))
}

/** Whether a side sees who stands at a place: it lies in its light, and not in a bush it has nobody in. */
export const isSeen = (seers: readonly Seer[], blind: readonly (readonly MapPoint[])[], at: MapPoint) =>
  seers.some(({ x, y, reach }) => Math.hypot(at.x - x, at.y - y) <= reach) &&
  !blind.some((outline) => inside(at, outline))

/** The rows or columns of cells whose middle lies between two places, the first and the last. */
const between = (from: number, to: number) =>
  [
    Math.max(0, Math.ceil((from + PAST) / CELL - 0.5)),
    Math.min(CELLS - 1, Math.floor((to + PAST) / CELL - 0.5)),
  ] as const
/** Where the middle of a row or column of cells lies. */
const middleOf = (index: number) => (index + 0.5) * CELL - PAST

/**
 * The light over the map, cell by cell from the top left one, from 0 for the dark to 255. It is worked out for every
 * picture of walking soldiers, so nothing is made for a cell.
 */
export function lightOf(seers: readonly Seer[], blind: readonly (readonly MapPoint[])[]): Uint8Array<ArrayBuffer> {
  const light = new Uint8Array(CELLS * CELLS)
  for (const { x, y, reach } of seers) {
    const far = reach + EDGE / 2
    const full = (reach - EDGE / 2) ** 2
    const [top, bottom] = between(y - far, y + far)
    for (let row = top; row <= bottom; row++) {
      const down = (middleOf(row) - y) ** 2
      const wide = Math.sqrt(Math.max(0, far * far - down))
      const [left, right] = between(x - wide, x + wide)
      for (let column = left; column <= right; column++) {
        const cell = row * CELLS + column
        if (light[cell] === 255) continue
        const away = down + (middleOf(column) - x) ** 2
        light[cell] = away <= full ? 255 : Math.max(light[cell]!, Math.round(255 * lightAt(reach, Math.sqrt(away))))
      }
    }
  }
  for (const outline of blind) {
    const [across, down] = [outline.map(({ x }) => x), outline.map(({ y }) => y)]
    const [top, bottom] = between(Math.min(...down), Math.max(...down))
    const [left, right] = between(Math.min(...across), Math.max(...across))
    for (let row = top; row <= bottom; row++)
      for (let column = left; column <= right; column++) {
        const cell = row * CELLS + column
        if (light[cell]! > 255 * HIDDEN && inside({ x: middleOf(column), y: middleOf(row) }, outline))
          light[cell] = 255 * HIDDEN
      }
  }
  return light
}

/** How much of the map lies in that light, in percent. */
export function shareLit(light: Uint8Array): number {
  const [first, last] = between(0, 100)
  let lit = 0
  for (let row = first; row <= last; row++)
    for (let column = first; column <= last; column++) if (light[row * CELLS + column]! >= 128) lit++
  return (100 * lit) / (last - first + 1) ** 2
}

/** The same place on the other side of the river: the two halves of the map lie across it from each other. */
export const mirrored = <Place extends MapPoint>(place: Place): Place => ({ ...place, x: place.y, y: place.x })
