import { alongPath, type MapPoint, type PlacedCallout, type Side } from "@aov/ui/lib/battle-map"
import type { Ground } from "@aov/ui/lib/map-grounds"

/** What the board points at on the ground itself. */
export interface GroundLight {
  /** The lanes and areas drawn with their edges, those further up last. */
  grounds: readonly Ground[]
  /** The walls, which stand out of every ground. */
  walls: readonly (readonly MapPoint[])[]
  /** The lane or area the reader has opened, and the way along it when it is a lane. */
  chosen: Ground | null
  way: readonly MapPoint[] | null
  /** The stretches of the lanes on which soldiers can meet. */
  stretches: readonly (readonly MapPoint[])[]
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
const SIDE = 2048

const FAINT = 0.4

/** What the board's own colours mean on the ground. */
export interface LightColors {
  gold: string
  blue: string
  red: string
}
const SAND = "#f3e6c4"
const WATER = "#7fe0ee"
const STONE = "#ffffff"

const colorOf = ({ kind, side }: { kind: Ground["kind"]; side: Side | null }, { blue, red }: LightColors) =>
  kind === "lane" ? SAND : kind === "river" ? WATER : side === "BLUE" ? blue : side === "RED" ? red : STONE

/**
 * Paints what the board says about the ground as a picture laid over the relief, so every line follows it up and down:
 * the lanes and areas with an edge each on its own side, so two that touch both show, and a fine line around the walls
 * between which one walks; the chosen one filled in gold; a monster's way as a dashed line with an arrow at each end.
 */
export function paintLight(light: GroundLight, margin: number, colors: LightColors): HTMLCanvasElement | null {
  const { grounds, chosen, way, route, stretches } = light
  const { gold } = colors
  const rings = light.callouts.filter((callout) => !callout.ref)
  if (!grounds.length && !chosen && !route && !rings.length) return null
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

  /** A ground with its edge drawn inside of it: a line, and a glow that fades towards the middle. */
  const region = (ground: Ground, color: string, fill: number, glow: number, line: number) => {
    paint.save()
    trace(ground.outline, true)
    paint.clip()
    paint.fillStyle = paint.strokeStyle = color
    paint.globalAlpha = fill
    paint.fill()
    for (const wide of [4.4, 3, 1.8]) {
      paint.globalAlpha = glow
      paint.lineWidth = wide
      paint.stroke()
    }
    paint.globalAlpha = line
    paint.lineWidth = 0.7
    paint.stroke()
    paint.restore()
  }
  /** Leaves the walls as they are. */
  const clearWalls = () => {
    paint.save()
    paint.globalCompositeOperation = "destination-out"
    for (const wall of light.walls) {
      trace(wall, true)
      paint.fill()
    }
    paint.restore()
  }
  const quiet = chosen ? 0.45 : 1
  for (const ground of grounds)
    if (ground.ref !== chosen?.ref) region(ground, colorOf(ground, colors), 0.05 * quiet, 0.07 * quiet, 0.75 * quiet)
  const lands = grounds.filter(({ kind }) => kind !== "lane")
  if (lands.length) {
    paint.save()
    paint.beginPath()
    for (const { outline } of lands)
      outline.forEach((point, index) => (index ? paint.lineTo(point.x, point.y) : paint.moveTo(point.x, point.y)))
    paint.clip("nonzero")
    paint.strokeStyle = STONE
    paint.globalAlpha = 0.5 * quiet
    paint.lineWidth = 0.44
    for (const wall of light.walls) {
      trace(wall, true)
      paint.stroke()
    }
    paint.restore()
  }
  if (chosen) region(chosen, gold, 0.2, 0.1, 1)
  clearWalls()

  paint.strokeStyle = STONE
  paint.globalAlpha = 0.42
  paint.lineWidth = 1.2
  for (const stretch of stretches) {
    trace(stretch, false)
    paint.stroke()
  }
  paint.globalAlpha = 1
  if (way) {
    paint.strokeStyle = "#fff3cf"
    paint.lineWidth = 0.6
    paint.setLineDash([1.4, 1.6])
    trace(way, false)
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
  paint.fillStyle = gold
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
