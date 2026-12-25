import { alongPath, type MapPoint, type PlacedCallout, type Side } from "@aov/ui/lib/battle-map"
import type { SettledGround } from "@aov/ui/lib/map-grounds"
import type { PatrolWay } from "@aov/ui/lib/map-patrol"
import type { LaneTower } from "@aov/ui/lib/map-waves"
import { TERRITORY_CELLS } from "@aov/ui/lib/map-territory"

/** What the board points at on the ground itself. */
export interface GroundLight {
  /** The lanes and areas drawn. */
  grounds: readonly SettledGround[]
  /** The area the reader has opened, and the code of the role: its lane stays clear beside the light of its way. */
  chosen: SettledGround | null
  role: string | null
  /** The outlines of the bushes to light. */
  bushes: readonly (readonly MapPoint[])[]
  /** The stretches of the lanes on which soldiers can meet. */
  stretches: readonly (readonly MapPoint[])[]
  /** The way a monster walks up and down, with the gates it leaps through. */
  route: PatrolWay | null
  /** Draws that way quietly, for a monster that is not on it at the time shown. */
  faintRoute: boolean
  callouts: readonly PlacedCallout[]
  /** The towers and bases whose reach is drawn, and the one the reader has opened. */
  guns: readonly LaneTower[]
  opened: LaneTower | null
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

/** An arrow at each end of a way, where the monster turns round, as the three points of its head. */
export const arrowHeads = ({ stretches }: PatrolWay): MapPoint[][] =>
  [stretches.at(-1)!, [...stretches[0]!].reverse()].map((way) => {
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

/** The gates of a way, with how wide each shines: that it comes out of at first is the largest. */
export const gatesOf = ({ rift, leaps }: PatrolWay): (MapPoint & { wide: number })[] => [
  ...(rift ? [{ ...rift, wide: 3.4 }] : []),
  ...leaps.slice(rift ? 1 : 0).flatMap(({ from, to }) => [from, to].map((at) => ({ ...at, wide: 2.1 }))),
]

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

/**
 * How the reach of a tower is drawn: its colour at its edge and at its middle, much stronger than that of an area so the
 * two are not taken for one another, then the line around it.
 */
const FIRE = { edge: 0.42, middle: 0.1, line: 0.95, wide: 0.5 }

/** The light round a bush, from its soft edge to its middle: how wide and how strong. */
const GLEAM = [
  [3.4, 0.16],
  [2.6, 0.22],
  [1.7, 0.8],
] as const

/** What the board's own colours mean on the ground. */
export interface LightColors {
  gold: string
  blue: string
  red: string
}
const SAND = "#f3e6c4"
const WATER = "#7fe0ee"
const STONE = "#ffffff"
/** The light a monster leaps in, and its gates. */
const GATE = "#c79bff"

const colorOf = ({ kind, side }: { kind: SettledGround["kind"]; side: Side | null }, { blue, red }: LightColors) =>
  kind === "lane" ? SAND : kind === "river" ? WATER : side === "BLUE" ? blue : side === "RED" ? red : STONE

/**
 * Paints what the board says about the ground as a picture laid over the relief, so every line follows it up and down:
 * the lanes and areas each in its colour up to the border it shares with the next; the chosen one in gold; how far the
 * towers shoot; a monster's way as a dashed line with an arrow at each end, dotted in the colour of its gates where it
 * leaps.
 */
export function paintLight(light: GroundLight, margin: number, colors: LightColors): HTMLCanvasElement | null {
  const { grounds, chosen, role, route, stretches, guns, opened } = light
  const { gold } = colors
  const rings = light.callouts.filter((callout) => !callout.ref)
  const reaches = opened ? [opened] : guns
  if (!grounds.length && !chosen && !route && !rings.length && !light.bushes.length && !reaches.length) return null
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

  // How far each tower shoots: a circle of its side, clear in the middle where its soldiers fight.
  for (const { x, y, reach, side } of reaches) {
    const color = side === "BLUE" ? colors.blue : colors.red
    const share = (part: number) => `color-mix(in srgb, ${color} ${part * 100}%, transparent)`
    paint.beginPath()
    paint.arc(x, y, reach - FIRE.wide / 2, 0, 2 * Math.PI)
    const spread = paint.createRadialGradient(x, y, reach * 0.55, x, y, reach)
    spread.addColorStop(0, share(FIRE.middle))
    spread.addColorStop(1, share(FIRE.edge))
    paint.globalAlpha = chosen || role ? QUIET : 1
    paint.fillStyle = spread
    paint.fill()
    paint.globalAlpha *= FIRE.line
    paint.strokeStyle = `color-mix(in srgb, ${color} 60%, #fff)`
    paint.lineWidth = FIRE.wide
    paint.stroke()
  }
  paint.globalAlpha = 1

  paint.strokeStyle = STONE
  paint.globalAlpha = 0.42
  paint.lineWidth = 1.2
  for (const stretch of stretches) {
    trace(stretch, false)
    paint.stroke()
  }
  paint.globalAlpha = light.faintRoute ? FAINT : 1
  if (route) {
    paint.strokeStyle = GATE
    paint.lineWidth = 0.95
    paint.setLineDash([0.01, 2])
    for (const { from, to } of route.leaps) {
      trace([from, to], false)
      paint.stroke()
    }
    paint.setLineDash([])
    for (const { x, y, wide } of gatesOf(route)) {
      const glow = paint.createRadialGradient(x, y, 0, x, y, wide)
      glow.addColorStop(0, "rgb(236 220 255 / 0.95)")
      glow.addColorStop(0.45, "rgb(168 108 255 / 0.6)")
      glow.addColorStop(1, "rgb(120 60 230 / 0)")
      paint.fillStyle = glow
      paint.fillRect(x - wide, y - wide, wide * 2, wide * 2)
      paint.beginPath()
      paint.arc(x, y, wide * 0.66, 0, 2 * Math.PI)
      paint.lineWidth = 0.36
      paint.stroke()
    }
    for (const [color, wide] of [
      ["rgb(6 12 24 / 0.55)", 1.5],
      ["#fff", 0.75],
    ] as const) {
      paint.strokeStyle = color
      paint.lineWidth = wide
      paint.setLineDash([1.9, 1.7])
      for (const stretch of route.stretches) {
        trace(stretch, false)
        paint.stroke()
      }
      paint.setLineDash([])
      for (const head of arrowHeads(route)) {
        trace(head, false)
        paint.stroke()
      }
    }
  }
  paint.globalAlpha = 1
  paint.strokeStyle = gold
  paint.fillStyle = gold
  // Wide enough to come out from under the blades all round.
  for (const bush of light.bushes) {
    trace(bush, true)
    for (const [wide, share] of GLEAM) {
      paint.lineWidth = wide
      paint.globalAlpha = share
      paint.stroke()
    }
  }
  paint.globalAlpha = 1
  paint.lineWidth = 0.5
  for (const ring of rings) {
    paint.beginPath()
    paint.arc(ring.x, ring.y, 3.2, 0, 2 * Math.PI)
    paint.strokeStyle = ring.other ? STONE : gold
    paint.setLineDash(ring.other ? [1.3, 1.2] : [])
    paint.globalAlpha = 0.2
    if (!ring.other) paint.fill()
    paint.globalAlpha = 1
    paint.stroke()
  }
  return canvas
}
