/**
 * What a picture of the patch notes shows beside its words (ADR-087). Each part has a scene of its own, so a reader
 * tells them apart before reading: the heroes stand in slanted slices by what became of them, the items lie strewn
 * like loot, the enchantments circle the one that changed most, the arcana fit together like a page of them, the
 * talents climb a slope, and a whole patch holds its heroes like a hand of cards.
 */
import { createCanvas, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import type { PatchCard } from "../../src/features/updates/shared-patch.ts"
import { SHARE_CARD } from "../../src/lib/share-cards.ts"
import { cover, fitText, font, frame, NIGHT, PANEL, SOFT, TEXT, tile, wrapText } from "./canvas.mts"
import { changeMark, toneOf } from "./change-marks.mts"
import type { PictureReader } from "./pictures.mts"

const { width: WIDTH, height: HEIGHT } = SHARE_CARD

export type Face = PatchCard["faces"][number]

const read = (picture: PictureReader, url: string | undefined) => (url ? picture(url) : Promise.resolve(null))

/** The art of an entry; its small picture where the art cannot be read. */
export const artOf = async (picture: PictureReader, { art, image }: Face) =>
  (await read(picture, art)) ?? (await read(picture, image))

/** `NIGHT` as an rgb() color of any opacity, for what fades into the card's ground. */
export const night = (alpha: number) => `rgb(18 20 25 / ${alpha * 100}%)`

/** Lights the whole card with the colors of a picture: it is drawn a few pixels wide, then stretched. */
export function glow(context: SKRSContext2D, image: Image | null, strength: number) {
  if (!image) return
  const small = createCanvas(12, 7)
  const colors = small.getContext("2d")
  colors.imageSmoothingQuality = "high"
  cover(colors, image, 0, 0, 12, 7)
  context.save()
  context.globalAlpha = strength
  context.drawImage(small, -WIDTH * 0.05, -HEIGHT * 0.05, WIDTH * 1.1, HEIGHT * 1.1)
  context.restore()
}

/** Where a picture of a scene lies: its middle, its size and how far it is turned, in degrees. */
interface Spot {
  x: number
  y: number
  size: number
  turn?: number
}

/** The middle of the room a scene has beside the words. */
const STAGE = { x: 868, y: 318 }

/** Items as loot: the first in the middle, the others around it, the last ones running off the card. */
const LOOT: readonly Spot[] = [
  { x: 850, y: 312, size: 262, turn: -7 },
  { x: 1078, y: 172, size: 186, turn: 11 },
  { x: 1062, y: 452, size: 196, turn: -13 },
  { x: 652, y: 150, size: 158, turn: 9 },
  { x: 664, y: 474, size: 166, turn: -15 },
  { x: 868, y: 560, size: 150, turn: 13 },
  { x: 864, y: 60, size: 138, turn: -11 },
  { x: 1204, y: 318, size: 140, turn: 7 },
  { x: 1212, y: 580, size: 148, turn: 10 },
  { x: 1214, y: 58, size: 124, turn: -9 },
]

/** One, two or three pictures, too few for their scene: they are large and lean on each other. */
const FEW: readonly (readonly Spot[])[] = [
  [{ x: 880, y: 316, size: 430 }],
  [
    { x: 786, y: 352, size: 386 },
    { x: 1058, y: 190, size: 268 },
  ],
  [
    { x: 790, y: 340, size: 346 },
    { x: 1056, y: 184, size: 240 },
    { x: 1046, y: 474, size: 220 },
  ],
]

/** One in the middle and the others on two circles around it, the outer one half off the card. */
const ORBITS = [
  { radius: 232, size: 138, count: 6, from: -62 },
  { radius: 388, size: 112, count: 10, from: -40 },
] as const

function orbits(count: number): readonly Spot[] {
  if (count <= FEW.length) return FEW[count - 1] ?? []
  const around = ORBITS.flatMap(({ radius, size, count: held, from }, at) => {
    const taken = at === 0 ? Math.min(held, count - 1) : held
    return Array.from({ length: taken }, (_, step): Spot => {
      const angle = ((from + (step * 360) / taken) * Math.PI) / 180
      return { x: STAGE.x + radius * Math.cos(angle), y: STAGE.y + radius * Math.sin(angle), size }
    })
  })
  return [{ ...STAGE, size: 268 }, ...around.filter(({ x }) => x > 560 && x < WIDTH + 40)]
}

/** Six around one, and six more around those, turned a little as a whole. */
function comb(count: number): readonly Spot[] {
  const size = count <= 7 ? 206 : 168
  const across = size * 0.98
  const tilt = (-11 * Math.PI) / 180
  const cells: Spot[] = []
  for (let row = -2; row <= 2; row++)
    for (let column = -2; column <= 2; column++) {
      const [x, y] = [(column + row / 2) * across, row * across * 0.87]
      cells.push({
        x: STAGE.x + x * Math.cos(tilt) - y * Math.sin(tilt),
        y: STAGE.y + x * Math.sin(tilt) + y * Math.cos(tilt),
        size,
      })
    }
  const far = ({ x, y }: Spot) => Math.hypot(x - STAGE.x, y - STAGE.y)
  return cells.filter(({ x }) => x > 590).sort((a, b) => far(a) - far(b))
}

/** A climb from the lower left to the upper right, each a little smaller than the one before. */
function slope(count: number): readonly Spot[] {
  const steps = Math.min(count, 5)
  return Array.from({ length: steps }, (_, at) => {
    const along = steps === 1 ? 0.4 : at / (steps - 1)
    return { x: 700 + 390 * along, y: 440 - 260 * along, size: (steps < 4 ? 300 : 236) - 74 * along }
  })
}

type Scene = Exclude<PatchCard["scene"], "slices" | "hand">

const SPOTS: Record<Scene, (count: number) => readonly Spot[]> = {
  loot: (count) =>
    FEW[count - 1]?.map((spot, at) => ({ ...spot, size: spot.size * 0.92, turn: at % 2 ? 9 : -7 })) ?? LOOT,
  orbits,
  comb,
  slope,
}

/** Pictures where their scene puts them, the first on top, each with the mark of what became of it. */
export async function strew(context: SKRSContext2D, scene: Scene, faces: readonly Face[], picture: PictureReader) {
  const spots = SPOTS[scene](faces.length).slice(0, faces.length)
  const images = await Promise.all(spots.map((_, at) => read(picture, faces[at]!.image)))
  glow(context, images[0]!, 0.42)
  if (scene === "orbits" && faces.length > FEW.length)
    for (const { radius } of ORBITS) frame(context, () => context.arc(STAGE.x, STAGE.y, radius, 0, Math.PI * 2))
  for (const [at, spot] of [...spots.entries()].reverse()) {
    const face = faces[at]!
    // A hero among the fixes is a square picture, like an item; the rest are round.
    const square = scene === "loot"
    lay(context, images[at]!, spot, square ? spot.size * 0.15 : spot.size / 2, scene !== "comb")
    const mark = Math.max(40, Math.round(spot.size * 0.24))
    const corner = square ? spot.size / 2 - mark * 0.35 : spot.size * 0.36
    const turn = ((spot.turn ?? 0) * Math.PI) / 180
    changeMark(
      context,
      face.kind,
      spot.x + corner * Math.cos(turn) + corner * Math.sin(turn) - mark / 2,
      spot.y + corner * Math.sin(turn) - corner * Math.cos(turn) - mark / 2,
      mark,
      NIGHT,
    )
  }
}

/** One picture on its spot; `framed` gives it a ground, an edge and a shadow, which a gem on its own does without. */
export function lay(
  context: SKRSContext2D,
  image: Image | null,
  { x, y, size, turn = 0 }: Spot,
  radius: number,
  framed = true,
) {
  context.save()
  context.translate(x, y)
  context.rotate((turn * Math.PI) / 180)
  if (framed) {
    context.save()
    context.shadowColor = "rgb(0 0 0 / 60%)"
    context.shadowBlur = 34
    context.shadowOffsetY = 12
    context.beginPath()
    context.roundRect(-size / 2, -size / 2, size, size, radius)
    context.fillStyle = PANEL
    context.fill()
    context.restore()
    tile(context, image, -size / 2, -size / 2, size, radius)
  } else if (image) context.drawImage(image, -size / 2, -size / 2, size, size)
  context.restore()
}

/** The heroes of a patch held like a hand of cards: the first in the middle, on top, and a little larger. */
export async function hand(context: SKRSContext2D, faces: readonly Face[], picture: PictureReader) {
  const shown = faces.slice(0, 5)
  const images = await Promise.all(shown.map((face) => artOf(picture, face)))
  glow(context, images[0]!, 0.42)
  const spread = shown.length > 3 ? 10.5 : 13
  for (const [at, face] of [...shown.entries()].reverse()) {
    // 0, then one step to each side in turn: right, left, further right, further left.
    const step = Math.ceil(at / 2) * (at % 2 ? 1 : -1)
    const [width, height] = at === 0 ? [262, 412] : [232, 366]
    context.save()
    context.translate(shown.length % 2 ? 900 : 850, 1150)
    context.rotate((step * spread * Math.PI) / 180)
    context.translate(0, at === 0 ? -850 : -812)
    card(context, images[at]!, width, height)
    const mark = 54
    changeMark(context, face.kind, step < 0 ? 14 - width / 2 : width / 2 - mark - 14, 14 - height / 2, mark, NIGHT)
    if (at === 0) {
      fitText(context, face.name, 700, 40, width - 32, 24)
      context.textAlign = "center"
      context.fillStyle = TEXT
      context.fillText(wrapText(context, face.name, width - 24, 1)[0]!, 0, height / 2 - 24)
      context.textAlign = "left"
    }
    context.restore()
  }
}

/** A portrait as a card around the origin, its foot dark enough for a name. */
function card(context: SKRSContext2D, image: Image | null, width: number, height: number) {
  const shape = () => context.roundRect(-width / 2, -height / 2, width, height, 20)
  context.save()
  context.shadowColor = "rgb(0 0 0 / 70%)"
  context.shadowBlur = 40
  context.shadowOffsetY = 10
  context.beginPath()
  shape()
  context.fillStyle = PANEL
  context.fill()
  context.restore()
  context.save()
  context.beginPath()
  shape()
  context.clip()
  if (image) cover(context, image, -width / 2, -height / 2, width, height)
  const shade = context.createLinearGradient(0, height * 0.12, 0, height / 2)
  shade.addColorStop(0, night(0))
  shade.addColorStop(1, night(0.9))
  context.fillStyle = shade
  context.fillRect(-width / 2, -height / 2, width, height)
  context.restore()
  frame(context, shape)
}

/**
 * How far a slice leans: its top is this much further right than its foot. The feet share what is left of the width,
 * and the outer slices reach into the two corners.
 */
const LEAN = 118
const MOST_SLICES = 7

/** The heroes in slanted slices the height of the card, those of one kind side by side over the kind and its count. */
export async function slices(context: SKRSContext2D, card: PatchCard, picture: PictureReader) {
  const groups = card.tallies.map((tally) => ({
    ...tally,
    faces: card.faces.filter((face) => face.word === tally.word),
    slices: 1,
  }))
  // The largest groups get the slices that are left, so nine stronger heroes weigh more than one weaker one.
  for (let left = Math.min(MOST_SLICES, card.faces.length) - groups.length; left > 0; left--) {
    const hungry = groups.reduce((a, b) => (b.faces.length / b.slices > a.faces.length / a.slices ? b : a))
    if (hungry.faces.length > hungry.slices) hungry.slices++
  }
  const total = groups.reduce((sum, group) => sum + group.slices, 0)
  const wide = (WIDTH - LEAN) / total
  let x = 0
  for (const group of groups) {
    const shown = group.faces.slice(0, group.slices)
    const images = await Promise.all(shown.map((face) => artOf(picture, face)))
    images.forEach((image, at) => slice(context, image, x + at * wide, wide, at === 0 ? 10 : 3))
    const width = wide * group.slices
    kindOf(context, group, x, width)
    x += width
  }
}

/** The outline of a slice whose foot starts at `x`. */
function leaning(context: SKRSContext2D, x: number, width: number) {
  const last = x + width > WIDTH - LEAN - 1
  context.beginPath()
  context.moveTo(x < 12 ? 0 : x + LEAN, 0)
  context.lineTo(x + LEAN + width, 0)
  context.lineTo(last ? WIDTH : x + width, HEIGHT)
  context.lineTo(x, HEIGHT)
  context.closePath()
}

function slice(context: SKRSContext2D, image: Image | null, x: number, width: number, gap: number) {
  context.save()
  leaning(context, x + gap, width - gap)
  context.clip()
  context.fillStyle = PANEL
  context.fillRect(x, 0, width + LEAN, HEIGHT)
  // The face of a portrait is near its top, so the picture starts where the title's ground ends.
  if (image) cover(context, image, x, 96, width + LEAN, HEIGHT - 96)
  context.restore()
}

/** What became of the heroes of a group: how many over the word for it, at the foot of its slices. */
function kindOf(
  context: SKRSContext2D,
  { kind, word, count }: { kind: string; word: string; count: number },
  x: number,
  width: number,
) {
  const tone = toneOf(kind)
  const shade = context.createLinearGradient(0, HEIGHT - 260, 0, HEIGHT)
  shade.addColorStop(0, night(0))
  shade.addColorStop(0.7, night(0.88))
  shade.addColorStop(1, night(0.96))
  context.save()
  leaning(context, x, width)
  context.clip()
  context.fillStyle = shade
  context.fillRect(x, 0, width + LEAN, HEIGHT)
  context.restore()
  const from = x + 26
  context.fillStyle = TEXT
  context.font = font(700, 92)
  context.fillText(String(count), from + 12, HEIGHT - 78)
  const beside = from + 12 + context.measureText(String(count)).width + 14
  changeMark(context, kind, beside, HEIGHT - 136, 48, NIGHT)
  context.font = font(700, fitText(context, word, 700, 36, width - 24, 20))
  context.fillStyle = tone === TEXT ? SOFT : tone
  context.fillText(word, from, HEIGHT - 34)
}
