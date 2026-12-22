import { useLayoutEffect, useState, type RefObject } from "react"
import type { Category, MapArea, MapLane, Marker, PlacedCallout } from "@aov/ui/lib/battle-map"
import { placeLabels, type Box, type LabelSpec, type Point } from "./map-labels"

/** A marker's face as a share of the board's --marker, by category (see map-board.css). */
const FACE: Partial<Record<Category, number>> = { EPIC: 1.42, STRUCTURE: 0.92, MONSTER: 0.82, MECHANIC: 0.64 }
/** How far markers on one place fan out, in --marker (see .wiki-map-marker in map-board.css). */
const FAN = 1.25

/** The element id of a big monster's name, of an area's name and of a callout, read back from `data-label`. */
export const markerLabelId = (ref: string) => `marker:${ref}`
export const areaLabelId = (code: string) => `area:${code}`
export const calloutLabelId = (index: number) => `callout:${index}`

/** The ring around a callout's own spot, as a share of the ground (its r in map-board.tsx), and around a marker, in px. */
const RING = 0.034
const MARKER_RING = 7

/**
 * Places the names drawn over the ground (`[data-label]` elements of the board's field) so they cover no marker and no
 * other name where the board has room. It measures the names and the field, and places them again whenever either
 * changes size, as when the window is resized or the font arrives. Returns each name's top left corner in percent of
 * the field, or null until the first measurement.
 */
export function useMapLabels(
  fieldRef: RefObject<HTMLDivElement | null>,
  markers: readonly Marker[],
  areas: readonly MapArea[],
  lanes: readonly MapLane[],
  callouts: readonly PlacedCallout[],
) {
  const [corners, setCorners] = useState<ReadonlyMap<string, Point> | null>(null)

  useLayoutEffect(() => {
    const field = fieldRef.current
    if (!field) return
    const place = () => {
      const width = field.clientWidth
      const height = field.clientHeight
      if (!width || !height) return
      const marker = parseFloat(getComputedStyle(field).getPropertyValue("--marker")) || 22
      const at = (x: number, y: number): Point => ({ x: (x / 100) * width, y: (y / 100) * height })
      const square = (centre: Point, size: number): Box => ({
        x: centre.x - size / 2,
        y: centre.y - size / 2,
        width: size,
        height: size,
      })

      const centres = new Map<string, { centre: Point; size: number }>()
      for (const drawn of markers) {
        const spread = (drawn.stack - (drawn.stackSize - 1) / 2) * marker * FAN
        const spot = at(drawn.spot.x, drawn.spot.y)
        const size = marker * (FACE[drawn.object.category] ?? 1)
        centres.set(drawn.ref, { centre: { x: spot.x + spread, y: spot.y - spread }, size })
      }
      const obstacles = [
        ...[...centres.values()].map(({ centre, size }) => square(centre, size)),
        ...lanes.flatMap((lane) => lane.positions.map((point) => square(at(point.x, point.y), marker * FAN))),
      ]

      const elements = new Map(
        [...field.querySelectorAll<HTMLElement>("[data-label]")].map((element) => [element.dataset.label!, element]),
      )
      const size = (id: string) => {
        const element = elements.get(id)
        return element && element.offsetWidth > 0 ? { width: element.offsetWidth, height: element.offsetHeight } : null
      }
      const rim = marker * 0.6
      const board = { x: -rim, y: -rim, width: width + 2 * rim, height: height + 2 * rim }

      // The notes of a mark come first and only keep off each other and what they point at: the rest is faint then.
      const rings = callouts.map((callout) => {
        const on = callout.ref ? centres.get(callout.ref) : undefined
        return on
          ? { centre: on.centre, radius: on.size / 2 + MARKER_RING }
          : { centre: at(callout.x, callout.y), radius: RING * width }
      })
      const notes = callouts.flatMap((callout, index): LabelSpec[] => {
        const id = calloutLabelId(index)
        const measured = size(id)
        // A note may be 42% of the board wide (map-board.css), so one right of the middle opens to the left.
        return measured ? [{ kind: "callout", id, ...rings[index]!, leftward: callout.x > 55, ...measured }] : []
      })
      const noted = placeLabels(
        board,
        rings.map(({ centre, radius }) => square(centre, radius * 2)),
        notes,
        1,
      )
      for (const note of notes) {
        const corner = noted.get(note.id)
        if (corner) obstacles.push({ ...corner, width: note.width, height: note.height })
      }

      const labels: LabelSpec[] = []
      for (const drawn of markers) {
        const measured = size(markerLabelId(drawn.ref))
        const found = centres.get(drawn.ref)
        if (measured && found)
          labels.push({
            kind: "marker",
            id: markerLabelId(drawn.ref),
            centre: found.centre,
            radius: found.size / 2,
            ...measured,
          })
      }
      // Small areas first: a cave has few free places around its monster, a jungle many.
      for (const area of [...areas].sort((a, b) => extent(a) - extent(b))) {
        const measured = size(areaLabelId(area.code))
        if (measured)
          labels.push({
            kind: "area",
            id: areaLabelId(area.code),
            outline: area.outline.map((point) => at(point.x, point.y)),
            ...measured,
          })
      }

      const placed = placeLabels(board, obstacles, labels, Math.max(4, width / 80))
      const next = new Map(
        [...noted, ...placed].map(([id, corner]) => [
          id,
          { x: (corner.x / width) * 100, y: (corner.y / height) * 100 },
        ]),
      )
      setCorners((current) => (sameCorners(current, next) ? current : next))
    }

    place()
    const observer = new ResizeObserver(place)
    observer.observe(field)
    for (const element of field.querySelectorAll("[data-label]")) observer.observe(element)
    return () => observer.disconnect()
  }, [fieldRef, markers, areas, lanes, callouts])

  return corners
}

/** The size of an area's outline box, to place the names of small areas first. */
function extent(area: MapArea) {
  const xs = area.outline.map((point) => point.x)
  const ys = area.outline.map((point) => point.y)
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))
}

function sameCorners(a: ReadonlyMap<string, Point> | null, b: ReadonlyMap<string, Point>) {
  if (!a || a.size !== b.size) return false
  for (const [id, corner] of b) {
    const other = a.get(id)
    if (!other || Math.abs(other.x - corner.x) > 0.05 || Math.abs(other.y - corner.y) > 0.05) return false
  }
  return true
}
