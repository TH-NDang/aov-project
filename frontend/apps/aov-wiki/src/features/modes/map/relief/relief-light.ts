import type { MapArea, MapLane, MapPoint, PlacedCallout } from "@aov/ui/lib/battle-map"

/** What the board points at on the ground itself. */
export interface GroundLight {
  areas: readonly MapArea[]
  area: MapArea | null
  lane: MapLane | null
  callouts: readonly PlacedCallout[]
}

/** The side of the picture the light is painted on; it covers the map and the margin around it. */
const SIDE = 1024

/**
 * Paints what the board points at as a picture laid over the relief, so a lane or the edge of an area follows the
 * ground up and down: areas as thin outlines, the chosen one filled, the chosen lane as a bright road.
 */
export function paintLight(light: GroundLight, margin: number, gold: string): HTMLCanvasElement | null {
  const { areas, area, lane } = light
  const rings = light.callouts.filter((callout) => !callout.ref)
  if (!areas.length && !area && !lane && !rings.length) return null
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
