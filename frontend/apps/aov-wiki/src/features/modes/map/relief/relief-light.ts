import { alongPath, type MapArea, type MapLane, type MapPoint, type PlacedCallout } from "@aov/ui/lib/battle-map"

/** What the board points at on the ground itself. */
export interface GroundLight {
  areas: readonly MapArea[]
  area: MapArea | null
  lane: MapLane | null
  /** The way a monster walks up and down, as `rounded` gives it. */
  route: readonly MapPoint[] | null
  /** Draws that way quietly, for a monster that is not on it at the time shown. */
  faintRoute: boolean
  callouts: readonly PlacedCallout[]
}

/** A way without its corners: a curve through the same points, as a denser line. */
export function rounded(route: readonly MapPoint[], steps = 8): MapPoint[] {
  const at = (index: number) => route[Math.max(0, Math.min(route.length - 1, index))]!
  const curve = (key: "x" | "y", index: number, t: number) => {
    const [a, b, c, d] = [at(index - 1)[key], at(index)[key], at(index + 1)[key], at(index + 2)[key]]
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  }
  const points = route.slice(1).flatMap((_, index) =>
    Array.from({ length: steps }, (_, step) => ({
      x: curve("x", index, step / steps),
      y: curve("y", index, step / steps),
    })),
  )
  return [...points, at(route.length - 1)]
}

/** An arrow at each end of a way that is walked in both directions, as the three points of its head. */
export const arrowHeads = (route: readonly MapPoint[]): MapPoint[][] =>
  [route, [...route].reverse()].map((way) => {
    const tip = way.at(-1)!
    const back = alongPath(way, 0.96)
    const [dx, dy] = [tip.x - back.x, tip.y - back.y]
    const size = 2.4 / (Math.hypot(dx, dy) || 1)
    const barb = (side: number) => ({
      x: tip.x - (dx + side * dy * 0.7) * size,
      y: tip.y - (dy - side * dx * 0.7) * size,
    })
    return [barb(1), tip, barb(-1)]
  })

/** The side of the picture the light is painted on; it covers the map and the margin around it. */
const SIDE = 1024

const FAINT = 0.4

/**
 * Paints what the board points at as a picture laid over the relief, so a lane or the edge of an area follows the
 * ground up and down: areas as thin outlines, the chosen one filled, the chosen lane as a bright road, a monster's way as
 * a dashed line with an arrow at each end.
 */
export function paintLight(light: GroundLight, margin: number, gold: string): HTMLCanvasElement | null {
  const { areas, area, lane, route } = light
  const rings = light.callouts.filter((callout) => !callout.ref)
  if (!areas.length && !area && !lane && !route && !rings.length) return null
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = SIDE
  const paint = canvas.getContext("2d")
  if (!paint) return null
  const scale = SIDE / (100 + 2 * margin)
  paint.scale(scale, scale)
  paint.translate(margin, margin)
  paint.lineJoin = "round"
  paint.lineCap = "round"
  const trace = (points: readonly MapPoint[], closed: boolean) => {
    paint.beginPath()
    points.forEach((point, index) => (index ? paint.lineTo(point.x, point.y) : paint.moveTo(point.x, point.y)))
    if (closed) paint.closePath()
  }

  paint.strokeStyle = "rgb(255 255 255 / 0.5)"
  paint.lineWidth = 0.35
  paint.setLineDash([1.4, 1])
  for (const each of areas) {
    trace(each.outline, true)
    paint.stroke()
  }
  paint.setLineDash([])
  paint.strokeStyle = gold
  paint.fillStyle = gold
  if (area) {
    trace(area.outline, true)
    paint.globalAlpha = 0.26
    paint.fill()
    paint.globalAlpha = 1
    paint.lineWidth = 0.55
    paint.stroke()
  }
  if (lane && lane.path.length > 1) {
    trace(lane.path, false)
    paint.globalAlpha = 0.42
    paint.lineWidth = 4.4
    paint.stroke()
    paint.globalAlpha = 1
    paint.strokeStyle = "#fff3cf"
    paint.lineWidth = 0.6
    paint.setLineDash([1.4, 1.6])
    paint.stroke()
    paint.setLineDash([])
  }
  paint.globalAlpha = light.faintRoute ? FAINT : 1
  if (route)
    for (const [color, wide] of [
      ["rgb(6 12 24 / 0.55)", 1.5],
      ["#fff", 0.75],
    ] as const) {
      paint.strokeStyle = color
      paint.lineWidth = wide
      paint.setLineDash([1.9, 1.7])
      trace(route, false)
      paint.stroke()
      paint.setLineDash([])
      for (const head of arrowHeads(route)) {
        trace(head, false)
        paint.stroke()
      }
    }
  paint.globalAlpha = 1
  paint.strokeStyle = gold
  paint.lineWidth = 0.5
  for (const ring of rings) {
    paint.beginPath()
    paint.arc(ring.x, ring.y, 3.2, 0, 2 * Math.PI)
    paint.globalAlpha = 0.2
    paint.fill()
    paint.globalAlpha = 1
    paint.stroke()
  }
  return canvas
}
