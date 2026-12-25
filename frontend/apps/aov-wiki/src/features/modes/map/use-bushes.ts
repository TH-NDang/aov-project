import { useMemo } from "react"
import { inside, terrainOf, type MapContent, type MapPoint } from "@aov/ui/lib/battle-map"
import { bushPlace } from "./relief/model/cast"
import { groundAt, type ScreenPoint, type Shown } from "./relief/relief-view"

type Outline = readonly MapPoint[]

const NONE: readonly Outline[] = []

/** How far over its foot the blades of a bush still take a press, in pixels. */
const BLADES = 10

/** The outlines of the bushes on the board: all of them, or none once the reader has turned them off. */
export function useBushes(content: MapContent, absent: ReadonlySet<string>): readonly Outline[] {
  const all = useMemo(() => terrainOf(content, "BUSH").map(({ outline }) => outline), [content])
  const place = useMemo(() => bushPlace(content), [content])
  return place && absent.has(place) ? NONE : all
}

/** The middle of the bush under a point of the board, across and down it, or null beside them all. */
export function bushAt(bushes: readonly Outline[], { matrix, width, height }: Shown, at: ScreenPoint): MapPoint | null {
  for (const down of [0, BLADES]) {
    const place = groundAt(matrix, { x: at.x / width, y: (at.y + down) / height })
    const bush = place && bushes.find((outline) => inside(place, outline))
    if (!bush) continue
    const sum = bush.reduce((all, { x, y }) => ({ x: all.x + x, y: all.y + y }), { x: 0, y: 0 })
    return { x: sum.x / bush.length, y: sum.y / bush.length }
  }
  return null
}
