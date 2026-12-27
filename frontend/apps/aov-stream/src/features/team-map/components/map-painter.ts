import type { Ring } from "../model/lands.ts"
import { ARCHIPELAGOS, LANDS, MAP_SIZE, mapPoint, NEIGHBOUR_BORDERS, NEIGHBOURS } from "../model/lands.ts"
import { LAND_CODES, type Feat, type LandCode, type MapTeam } from "../../../lib/team-influence.ts"
import { landShape } from "../model/land-plan.ts"
import { mapPlace, viewPlace, type Camera, type View } from "../model/map-camera.ts"
import type { ShownPlace, ShownTerritory } from "../model/map-picture.ts"
import { artFor, type LogoArt } from "./logo-art.ts"

/** The colours of the map, read from its sheet for the theme on show. */
export const COLOURS = [
  "sea",
  "grid",
  "shore",
  "around",
  "around-line",
  "land",
  "border",
  "coast",
  "ink",
  "quiet",
  "halo",
  "gold",
  "silver",
  "bronze",
  "plain",
  "on-medal",
] as const
export type MapColours = Record<(typeof COLOURS)[number], string>

export type MapWord = {
  text: string
  x: number
  y: number
  kind: "land" | "around" | "sea"
  /** The divided country it names. */
  land?: LandCode
  /** The side of its point the word runs to. */
  side: "left" | "middle" | "right"
}

/** All that a picture of the map is made of, besides where the camera stands. */
export type MapScene = {
  lands: ReadonlyMap<LandCode, ShownTerritory[]>
  arts: ReadonlyMap<string, LogoArt>
  theme: "light" | "dark"
  colours: MapColours
  font: string
  words: readonly MapWord[]
  /** The names of the two archipelagos, in their order. */
  archipelagos: readonly string[]
  chosen: string | null
  pointed: string | null
  /** What is written on land that no team has won. */
  free: string
  /** The words for a place of a team, as the map writes them once there is room. */
  featWords: (feat: Feat) => { place: string; event: string }
}

/** Points nearer than this to the one before are left out of the outlines while the map is small. */
const COARSE = 9

/** Draws a line through the middles of its steps, bent at each point, so a coast stays soft from near. */
function traceSoft(path: Path2D, line: Ring, closed: boolean) {
  const count = line.length / 2
  const at = (index: number) => [line[(index % count) * 2]!, line[(index % count) * 2 + 1]!] as const
  const middle = (index: number) => {
    const [[x1, y1], [x2, y2]] = [at(index), at(index + 1)]
    return [(x1 + x2) / 2, (y1 + y2) / 2] as const
  }
  path.moveTo(...(closed ? middle(count - 1) : at(0)))
  for (let index = closed ? 0 : 1; index < (closed ? count : count - 1); index += 1)
    path.quadraticCurveTo(...at(index), ...middle(index))
  if (closed) path.closePath()
  else path.lineTo(...at(count - 1))
}
/** Draws a line from point to point, without those nearer than `least` to the one before. */
function trace(path: Path2D, line: Ring, closed: boolean, least = 0) {
  let [lastX, lastY] = [line[0]!, line[1]!]
  path.moveTo(lastX, lastY)
  for (let at = 2; at < line.length; at += 2) {
    const [x, y] = [line[at]!, line[at + 1]!]
    if (least && Math.abs(x - lastX) + Math.abs(y - lastY) < least) continue
    path.lineTo(x, y)
    ;[lastX, lastY] = [x, y]
  }
  if (closed) path.closePath()
}
function pathOf(lines: readonly Ring[], closed: boolean) {
  const path = new Path2D()
  for (const line of lines) trace(path, line, closed)
  return path
}

type Paths = { lands: Record<LandCode, Path2D>; around: Path2D; borders: Path2D }
function outlines(least: number): Paths {
  const draw = (lines: readonly Ring[], closed: boolean) => {
    const path = new Path2D()
    for (const line of lines) {
      if (least) trace(path, line, closed, least)
      else traceSoft(path, line, closed)
    }
    return path
  }
  return {
    lands: Object.fromEntries(LAND_CODES.map((code) => [code, draw(LANDS[code], true)])) as Paths["lands"],
    around: draw(NEIGHBOURS, true),
    borders: draw(NEIGHBOUR_BORDERS, false),
  }
}
let fine: Paths | null = null
let coarse: Paths | null = null

/** Meridians and parallels, five degrees apart. */
function gridLines() {
  const path = new Path2D()
  for (let longitude = 80; longitude < 158; longitude += 5) {
    const [x] = mapPoint(longitude, 0)
    path.moveTo(x, 0)
    path.lineTo(x, MAP_SIZE.height)
  }
  for (let latitude = -25; latitude < 44; latitude += 5) {
    const [, y] = mapPoint(0, latitude)
    path.moveTo(0, y)
    path.lineTo(MAP_SIZE.width, y)
  }
  return path
}
let grid: Path2D | null = null

/** From 0 at `from` to 1 at `to`. */
const rise = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)))

/** As large as a logo is drawn, in pixels, however near the map comes: the main one of a territory and the others. */
const MOST = { main: 112, rest: 40 }

/** The medal of a place, plain for the fourth. */
const MEDALS = ["gold", "silver", "bronze"] as const

/** The outlines of the territories at rest are the same from frame to frame, and so are their paths. */
const kept = new WeakMap<object, Path2D>()
function keptPath(of: object, lines: readonly Ring[], closed: boolean) {
  const known = kept.get(of)
  if (known) return known
  const path = pathOf(lines, closed)
  kept.set(of, path)
  return path
}

export function paintMap(
  context: CanvasRenderingContext2D,
  scene: MapScene,
  camera: Camera,
  view: View,
  sharp: number,
) {
  const { colours, lands, theme, arts, chosen, pointed } = scene
  const { scale } = camera
  coarse ??= outlines(COARSE)
  const paths = scale < 0.3 ? coarse : (fine ??= outlines(0))
  grid ??= gridLines()
  const onMap = () =>
    context.setTransform(
      scale * sharp,
      0,
      0,
      scale * sharp,
      (view.width / 2 - camera.x * scale) * sharp,
      (view.height / 2 - camera.y * scale) * sharp,
    )
  const onView = () => context.setTransform(sharp, 0, 0, sharp, 0, 0)
  const [left, top] = mapPlace(camera, view, 0, 0)
  const [right, bottom] = mapPlace(camera, view, view.width, view.height)
  const seen = LAND_CODES.filter((code) => {
    const { bounds } = landShape(code)
    return bounds.right > left && bounds.left < right && bounds.bottom > top && bounds.top < bottom
  })
  /** A width in pixels of the view, on the map. */
  const thick = (pixels: number) => pixels / scale

  onView()
  context.globalAlpha = 1
  context.fillStyle = colours.sea
  context.fillRect(0, 0, view.width, view.height)
  onMap()
  context.lineJoin = "round"
  context.lineCap = "round"
  context.strokeStyle = colours.grid
  context.lineWidth = thick(1)
  context.stroke(grid)

  // Shallow water: two wide pale lines under the coast, as old charts draw it. They are too wide for its small bends.
  context.strokeStyle = colours.shore
  for (const width of [20, 10]) {
    context.lineWidth = thick(width)
    for (const code of seen) context.stroke(coarse.lands[code])
  }
  context.fillStyle = colours.around
  context.fill(paths.around)
  context.strokeStyle = colours["around-line"]
  context.lineWidth = thick(1)
  context.stroke(paths.around)
  context.setLineDash([thick(4), thick(3)])
  context.stroke(paths.borders)
  context.setLineDash([])

  for (const code of seen) {
    const territories = lands.get(code) ?? []
    context.save()
    context.clip(paths.lands[code], "evenodd")
    context.fillStyle = colours.land
    const { bounds } = landShape(code)
    context.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top)
    const drawn = territories.map((territory) => ({
      ...territory,
      path: keptPath(territory.outline, [territory.outline], true),
    }))
    for (const { team, path } of drawn) {
      const fill = team ? arts.get(team.id)?.tint[theme] : colours.around
      if (!fill) continue
      context.globalAlpha = team && chosen && chosen !== team.id ? 0.4 : 1
      context.fillStyle = fill
      context.fill(path)
    }
    context.globalAlpha = 1
    context.strokeStyle = colours.border
    context.lineWidth = thick(1.4)
    for (const { borders } of drawn) context.stroke(keptPath(borders, borders, false))
    const marked = drawn.filter(({ team }) => team && (team.id === chosen || team.id === pointed))
    for (const { team, path } of marked) {
      context.strokeStyle = colours.ink
      context.lineWidth = thick(team!.id === chosen ? 3.5 : 2)
      context.stroke(path)
      context.save()
      context.clip(path)
      context.lineWidth = thick(team!.id === chosen ? 5 : 3)
      context.stroke(paths.lands[code])
      context.restore()
    }
    context.restore()
    context.strokeStyle = colours.coast
    context.lineWidth = thick(1.2)
    context.stroke(paths.lands[code])
  }

  // Coral islands, never smaller than a dot.
  context.fillStyle = colours.coast
  for (const { islands } of ARCHIPELAGOS)
    for (const [x, y] of islands) {
      context.beginPath()
      context.arc(x, y, Math.max(3, thick(1.3)), 0, Math.PI * 2)
      context.fill()
    }

  onView()
  paintWords(context, scene, camera, view)
  for (const code of seen)
    for (const territory of lands.get(code) ?? []) paintMarks(context, scene, territory, camera, view)
  context.globalAlpha = 1
}

function haloed(context: CanvasRenderingContext2D, colours: MapColours, text: string, x: number, y: number, width = 3) {
  context.lineWidth = width
  context.strokeStyle = colours.halo
  context.strokeText(text, x, y)
  context.fillText(text, x, y)
}

/**
 * The names of countries and seas. The two archipelagos are always named; of the others, a name that would run into one
 * written before it, or out of the view, is left out. A country that fills the view needs no name beside it.
 */
function paintWords(context: CanvasRenderingContext2D, scene: MapScene, camera: Camera, view: View) {
  const { colours, font } = scene
  const taken: { left: number; top: number; right: number; bottom: number }[] = []
  /** Where a word stands, or null where there is no room for it. */
  const settle = (text: string, x: number, y: number, side: MapWord["side"], always = false) => {
    const { width } = context.measureText(text)
    const left = side === "left" ? x - 12 - width : side === "right" ? x + 12 : x - width / 2
    const box = { left: left - 6, top: y - 10, right: left + width + 6, bottom: y + 10 }
    const inside = box.left > 0 && box.right < view.width && box.top > 0 && box.bottom < view.height
    const free = taken.every(
      (other) => box.right < other.left || box.left > other.right || box.bottom < other.top || box.top > other.bottom,
    )
    if (!always && !(inside && free)) return null
    taken.push(box)
    return left
  }
  context.textAlign = "left"
  context.textBaseline = "middle"
  context.lineJoin = "round"
  context.fillStyle = colours.ink
  context.font = `500 12px ${font}`
  ARCHIPELAGOS.forEach(({ label }, at) => {
    const [x, y] = viewPlace(camera, view, ...label)
    const name = scene.archipelagos[at]!
    haloed(context, colours, name, settle(name, x - 12, y, "right", true)!, y)
  })
  for (const { text, x, y, kind, side, land } of scene.words) {
    context.globalAlpha = 1
    if (land) {
      const { bounds } = landShape(land)
      context.globalAlpha = 1 - rise(((bounds.bottom - bounds.top) * camera.scale) / view.height, 0.82, 1)
    }
    context.letterSpacing = land ? "1.5px" : "0.4px"
    context.font = land ? `700 13px ${font}` : `${kind === "sea" ? "italic " : ""}500 12px ${font}`
    context.fillStyle = land ? colours.ink : colours.quiet
    const [atX, atY] = viewPlace(camera, view, x, y)
    const left = settle(text, atX, atY, side)
    if (left != null) haloed(context, colours, text, left, atY)
  }
  context.globalAlpha = 1
  context.letterSpacing = "0px"
}

function stamp(context: CanvasRenderingContext2D, art: LogoArt, x: number, y: number, radius: number, sharp = 2) {
  const width = (2 * radius * art.ratio) / Math.hypot(1, art.ratio)
  const height = width / art.ratio
  context.drawImage(artFor(art, Math.max(width, height) * sharp), x - width / 2, y - height / 2, width, height)
}

function paintMarks(
  context: CanvasRenderingContext2D,
  scene: MapScene,
  { team, main, rest }: ShownTerritory,
  camera: Camera,
  view: View,
) {
  const { colours, font } = scene
  const away = scene.chosen && scene.chosen !== team?.id ? 0.35 : 1
  const placed = (place: ShownPlace) => {
    const [x, y] = viewPlace(camera, view, place.x, place.y)
    const radius = place.radius * camera.scale
    const seen = x + radius > 0 && x - radius < view.width && y + radius > 0 && y - radius < view.height
    return seen ? { x, y, radius } : null
  }
  context.textAlign = "center"
  context.textBaseline = "middle"
  if (!team) {
    const spot = main && placed(main)
    if (!spot || spot.radius < 34) return
    context.globalAlpha = away * main.opacity
    context.font = `500 12px ${font}`
    context.fillStyle = colours.quiet
    return haloed(context, colours, scene.free, spot.x, spot.y)
  }
  const art = scene.arts.get(team.id)
  if (!art) return
  rest.forEach((place, at) => {
    const spot = placed(place)
    if (!spot || spot.radius < 3) return
    const { x, y, radius } = spot
    const counted = team.feats[at]
    let near = 0
    if (counted && radius > 30) {
      const { place: rank, event } = scene.featWords(counted.feat)
      context.font = `600 12px ${font}`
      const width = Math.max(context.measureText(rank).width, context.measureText(event).width)
      near = rise(radius, width / 2, width / 2 + 8)
      if (near) {
        context.globalAlpha = away * place.opacity * near
        paintFeat(context, scene, Number.parseInt(counted.feat.place, 10), rank, event, x, y)
      }
    }
    if (near === 1) return
    context.globalAlpha = away * place.opacity * (1 - near) * 0.92
    stamp(context, art, x, y, Math.min(MOST.rest, radius * 0.94))
  })
  const spot = main && placed(main)
  if (!spot || spot.radius < 2) return
  const { x, y } = spot
  const radius = Math.min(MOST.main, spot.radius)
  context.globalAlpha = away * main.opacity
  // Under a logo large enough its name comes in, for which the logo makes room.
  const named = rise(radius, 19.4, 19.8)
  stamp(context, art, x, y - radius * 0.14 * named, radius * (0.98 - 0.16 * named))
  if (!named) return
  context.globalAlpha = away * main.opacity * named
  context.fillStyle = colours.ink
  const size = Math.min(20, 12 + Math.max(0, radius - 30) / 14)
  const share = `${Math.max(1, Math.round(team.share * 100))}%`
  context.font = `700 ${size}px ${font}`
  haloed(context, colours, `${nameOf(team)} ${share}`, x, y + Math.max(radius * 0.74, radius * 0.6 + 7), 4)
}

const nameOf = ({ shortName, name }: MapTeam) => shortName || name

function paintFeat(
  context: CanvasRenderingContext2D,
  { colours, font }: MapScene,
  rank: number,
  place: string,
  event: string,
  x: number,
  y: number,
) {
  context.beginPath()
  context.arc(x, y - 21, 9, 0, Math.PI * 2)
  context.lineWidth = 4
  context.strokeStyle = colours.halo
  context.stroke()
  context.fillStyle = colours[MEDALS[rank - 1] ?? "plain"]
  context.fill()
  context.fillStyle = colours["on-medal"]
  context.font = `700 12px ${font}`
  context.fillText(String(rank), x, y - 20.5)
  context.fillStyle = colours.ink
  context.font = `700 12px ${font}`
  haloed(context, colours, place, x, y)
  context.font = `500 12px ${font}`
  haloed(context, colours, event, x, y + 15)
}
