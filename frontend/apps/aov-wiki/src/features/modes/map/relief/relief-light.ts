import { alongPath, type MapPoint, type PlacedCallout, type Side } from "@aov/ui/lib/battle-map"
import type { SettledGround } from "@aov/ui/lib/map-grounds"
import { TERRITORY_CELLS } from "@aov/ui/lib/map-territory"

/** What the board points at on the ground itself. */
export interface GroundLight {
  /** The lanes and areas drawn. */
  grounds: readonly SettledGround[]
  /** The area the reader has opened, and the code of the role: its lane stays clear beside the light of its way. */
  chosen: SettledGround | null
  role: string | null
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

/** Adds a closed curve past the points of a ring to the path. */
function curve(paint: CanvasRenderingContext2D, ring: readonly MapPoint[]) {
  const between = (a: MapPoint, b: MapPoint) => [(a.x + b.x) / 2, (a.y + b.y) / 2] as const
  paint.moveTo(...between(ring.at(-1)!, ring[0]!))
  ring.forEach((point, index) =>
    paint.quadraticCurveTo(point.x, point.y, ...between(point, ring[(index + 1) % ring.length]!)),
  )
  paint.closePath()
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

/** How a ground is drawn: its colour all over and at its border, then the line, half of whose width is seen. */
interface GroundLook {
  fill: number
  glow: number
  line: number
  wide: number
}
const PLAIN: GroundLook = { fill: 0.04, glow: 0.2, line: 0.9, wide: 0.62 }
const CHOSEN: GroundLook = { fill: 0.16, glow: 0.34, line: 1, wide: 0.8 }
/** What is left of the others while the reader has one open. */
const QUIET = 0.45

/** What the board's own colours mean on the ground. */
export interface LightColors {
  gold: string
  blue: string
  red: string
}
const SAND = "#f3e6c4"
const WATER = "#7fe0ee"
const STONE = "#ffffff"

const colorOf = ({ kind, side }: { kind: SettledGround["kind"]; side: Side | null }, { blue, red }: LightColors) =>
  kind === "lane" ? SAND : kind === "river" ? WATER : side === "BLUE" ? blue : side === "RED" ? red : STONE

/**
 * Paints what the board says about the ground as a picture laid over the relief, so every line follows it up and down:
 * the lanes and areas each in its colour up to the border it shares with the next; the chosen one in gold; a monster's way as a dashed line with
 * an arrow at each end.
 */
export function paintLight(light: GroundLight, margin: number, colors: LightColors): HTMLCanvasElement | null {
  const { grounds, chosen, role, route, stretches } = light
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

  /** A ground in its colour, strongest at its border, and the border itself as a fine line inside of it. */
  const region = ({ rings, depth }: SettledGround, color: string, look: GroundLook, share: number) => {
    paint.save()
    paint.beginPath()
    for (const ring of rings) curve(paint, ring)
    paint.clip("evenodd")
    paint.globalAlpha = share
    if (tint(color, depth, look)) paint.drawImage(cells, 0, 0, 100, 100)
    paint.strokeStyle = color
    paint.globalAlpha = look.line * share
    paint.lineWidth = look.wide
    paint.stroke()
    paint.restore()
  }
  const cells = document.createElement("canvas")
  cells.width = cells.height = TERRITORY_CELLS
  const cell = cells.getContext("2d", { willReadFrequently: true })
  /** Fills the small picture a ground's colour is spread from, which has no steps once it is drawn large. */
  const tint = (color: string, depth: Float32Array, { fill, glow }: GroundLook) => {
    if (!cell) return false
    cell.fillStyle = color
    cell.fillRect(0, 0, 1, 1)
    const [r, g, b] = cell.getImageData(0, 0, 1, 1).data
    const picture = cell.createImageData(TERRITORY_CELLS, TERRITORY_CELLS)
    depth.forEach((deep, index) => picture.data.set([r!, g!, b!, 255 * (fill + glow * (1 - deep) ** 2)], index * 4))
    cell.putImageData(picture, 0, 0)
    return true
  }
  for (const ground of grounds) {
    if (ground.ref === chosen?.ref) continue
    const quiet = (chosen || role) && ground.ref !== role ? QUIET : 1
    region(ground, colorOf(ground, colors), PLAIN, quiet)
  }
  if (chosen) region(chosen, gold, CHOSEN, 1)

  paint.strokeStyle = STONE
  paint.globalAlpha = 0.42
  paint.lineWidth = 1.2
  for (const stretch of stretches) {
    trace(stretch, false)
    paint.stroke()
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
