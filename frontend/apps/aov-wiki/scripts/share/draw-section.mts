/**
 * Draws a section's page as the picture of its link preview (ADR-067): the section's name, its line and the site on
 * the left, and the section's own scene, each laid out in its own way (see `section-card.mts`).
 */
import { ARCANA_DISC_RIM, ARCANA_MARK_TONES } from "@aov/ui/lib/arcana-marks"
import { GAME_ICON_PATHS, type GameIconName } from "@aov/ui/lib/game-icon-paths"
import { createCanvas, Path2D, type CanvasGradient, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import { SHARE_CARD } from "../../src/lib/share-cards.ts"
import { drawBrand } from "./brand.mts"
import {
  circle,
  fitText,
  font,
  frame,
  JPEG_QUALITY,
  LINE,
  NIGHT,
  PANEL,
  SOFT,
  TEXT,
  tile,
  wrapText,
} from "./canvas.mts"
import type { PictureReader } from "./pictures.mts"
import { scenePictures, type ArcanaColor, type SectionCard, type SectionScene } from "./section-card.mts"

const { width: WIDTH, height: HEIGHT } = SHARE_CARD
const SIDE = 72
/** Where a scene stands: the right part of the card. */
const STAGE = { x: 548, width: WIDTH - 548 - SIDE }
const MIDDLE = STAGE.x + STAGE.width / 2
/** The portraits of heroes and skins as the API gives them. */
const PORTRAIT_RATIO = 436 / 278
const DEGREE = Math.PI / 180

type Pictures = ReadonlyMap<string, Image | null>
type Context = SKRSContext2D
type Picture = (url: string) => Image | null

export async function drawSection(
  card: SectionCard,
  picture: PictureReader,
  logo: Image | null = null,
): Promise<Buffer> {
  const canvas = createCanvas(WIDTH, HEIGHT)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.fillStyle = NIGHT
  context.fillRect(0, 0, WIDTH, HEIGHT)

  const urls = [...new Set(scenePictures(card.scene))]
  const pictures: Pictures = new Map(await Promise.all(urls.map(async (url) => [url, await picture(url)] as const)))
  drawScene(context, card.scene, (url) => pictures.get(url) ?? null)
  if (card.scene.kind === "board") drawWords(context, card, { top: 64, width: WIDTH - 2 * SIDE, lines: 1 })
  else drawWords(context, card, { width: STAGE.x - SIDE - 56, lines: 3 })
  drawBrand(context, logo, SIDE, HEIGHT - 60, 26)
  return canvas.encode("jpeg", JPEG_QUALITY)
}

function drawScene(context: Context, scene: SectionScene, image: Picture) {
  switch (scene.kind) {
    case "wall":
      return drawWall(context, scene.icons.map(image))
    case "banners":
      return drawBanners(context, scene.branches, image)
    case "discs":
      return drawDiscs(context, scene.colors)
    case "trio":
      return drawTrio(context, scene.spells, image)
    case "fan":
      return drawFan(context, scene.skins, image)
    case "slices":
      return drawSlices(context, scene.portraits.map(image))
    case "board":
      drawLoose(context, scene.loose, image)
      return drawBoard(context, scene.items.map(image))
    case "mark":
      return drawMark(context, scene.mark)
  }
}

/**
 * The game over the section's name, then its line, standing in the middle of the room above the site's name, or from
 * `top` for a scene that takes the lower part of the card.
 */
function drawWords(
  context: Context,
  card: SectionCard,
  { width, lines, top }: { width: number; lines: number; top?: number },
) {
  context.textAlign = "left"
  context.textBaseline = "alphabetic"
  const size = fitText(context, card.name, 700, 84, width, 52)
  const name = wrapText(context, card.name, width, 2)
  context.font = font(600, 30)
  const said = wrapText(context, card.line, width, lines)
  const height = 30 + name.length * (size + 8) + 18 + said.length * 42
  let y = (top ?? 60 + Math.max(0, (HEIGHT - 2 * 60 - 70 - height) / 2)) + 26

  context.fillStyle = SOFT
  context.font = font(600, 26)
  context.fillText(card.game, SIDE, y)
  context.fillStyle = TEXT
  context.font = font(700, size)
  for (const row of name) {
    y += size + 8
    context.fillText(row, SIDE, y)
  }
  y += 18
  context.fillStyle = SOFT
  context.font = font(600, 30)
  for (const row of said) {
    y += 42
    context.fillText(row, SIDE, y)
  }
}

/** A soft light behind a scene, so dark pictures still stand off the page. */
function glow(context: Context, x: number, y: number, radius: number, tone = "rgb(64 72 90 / 45%)") {
  const light = context.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, tone)
  light.addColorStop(1, "rgb(18 20 25 / 0%)")
  context.fillStyle = light
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

/** `color` mixed with `other`, `share` of it, as CSS `color-mix` in sRGB, with `alpha` of it showing. */
function mix(color: string, other: string, share: number, alpha = 1) {
  const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
  const [a, b] = [channels(color), channels(other)]
  return `rgb(${a.map((value, at) => Math.round(value * share + b[at]! * (1 - share))).join(" ")} / ${alpha})`
}

function cover(context: Context, image: Image, x: number, y: number, width: number, height: number, fromTop = false) {
  const scale = Math.max(width / image.width, height / image.height)
  const [drawnWidth, drawnHeight] = [image.width * scale, image.height * scale]
  const top = fromTop ? y : y + (height - drawnHeight) / 2
  context.drawImage(image, x + (width - drawnWidth) / 2, top, drawnWidth, drawnHeight)
}

/** Night over the words' side of the card, so a scene that reaches under them leaves them readable. */
function shadeLeft(context: Context, solidTo: number, clearAt: number) {
  const shade = context.createLinearGradient(0, 0, clearAt, 0)
  shade.addColorStop(0, NIGHT)
  shade.addColorStop(solidTo / clearAt, NIGHT)
  shade.addColorStop(1, "rgb(18 20 25 / 0%)")
  context.fillStyle = shade
  context.fillRect(0, 0, clearAt, HEIGHT)
}

function lifted(context: Context, draw: () => void, blur = 24, drop = 8) {
  context.save()
  context.shadowColor = "rgb(0 0 0 / 55%)"
  context.shadowBlur = blur
  context.shadowOffsetY = drop
  draw()
  context.restore()
}

/**
 * The items: the shop as a wall of icons laid back like its floor, as the old head of the items page drew it, fading
 * out towards the words.
 */
function drawWall(context: Context, icons: readonly (Image | null)[]) {
  const [size, gap, columns, rows] = [84, 18, 11, 11]
  const step = size + gap
  context.save()
  context.translate(880, 300)
  context.scale(1, 0.6)
  context.rotate(-32 * DEGREE)
  context.globalAlpha = 0.9
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      const icon = icons[(row * columns + column) % icons.length] ?? null
      tile(context, icon, (column - columns / 2) * step, (row - rows / 2) * step, size, 14)
    }
  context.restore()
  // The wall fades out at its edges, most towards the words.
  context.save()
  context.translate(WIDTH * 0.74, HEIGHT * 0.46)
  context.scale(WIDTH * 0.62, HEIGHT * 1.05)
  const fade = context.createRadialGradient(0, 0, 0, 0, 0, 1)
  fade.addColorStop(0.45, "rgb(18 20 25 / 0%)")
  fade.addColorStop(0.9, NIGHT)
  context.fillStyle = fade
  context.fillRect(-2, -2, 4, 4)
  context.restore()
  shadeLeft(context, 380, 640)
}

/** The enchantments: each branch a slanted banner in its own colour, with its emblem and its name. */
function drawBanners(
  context: Context,
  branches: Extract<SectionScene, { kind: "banners" }>["branches"],
  image: Picture,
) {
  const slant = Math.tan(-10 * DEGREE)
  const gap = 12
  const left = 500
  // The last banner ends at the card's edge, so every branch's emblem and name stays whole.
  const width = (WIDTH - left - gap * (branches.length - 1)) / branches.length
  const centre = HEIGHT * 0.38
  // A slanted banner's middle sits off its upright middle by the slant times the height from the card's middle line.
  const lean = (y: number) => slant * (y - HEIGHT / 2)
  // One size for every branch's name, the largest at which the longest still fits in two lines.
  const room = width - 24
  const named = Math.min(...branches.map((branch) => fitLines(context, branch.name, room, 2, 26, 18)))
  branches.forEach((branch, at) => {
    const x = left + at * (width + gap)
    const middle = x + width / 2
    context.save()
    // Slanted about the card's middle line, so every banner leans the same way by the same amount.
    context.transform(1, 0, slant, 1, -slant * (HEIGHT / 2), 0)
    context.beginPath()
    context.rect(x, -20, width, HEIGHT + 40)
    const ground = context.createLinearGradient(0, 0, 0, HEIGHT)
    ground.addColorStop(0, mix(branch.tone, NIGHT, 0.3))
    ground.addColorStop(1, mix(branch.tone, NIGHT, 0.06))
    context.fillStyle = ground
    context.fill()
    context.clip()
    glow(context, x + width / 2, centre, width * 0.95, mix(branch.tone, NIGHT, 0.5, 0.8))
    context.restore()
    const emblem = branch.emblem ? image(branch.emblem) : null
    const size = Math.min(128, width - 28)
    if (emblem)
      lifted(
        context,
        () => context.drawImage(emblem, middle + lean(centre) - size / 2, centre - size / 2, size, size),
        16,
        6,
      )
    context.textAlign = "center"
    context.fillStyle = mix(branch.tone, TEXT, 0.55)
    context.font = font(700, named)
    wrapText(context, branch.name, room, 2).forEach((line, row) => {
      const y = centre + size / 2 + 48 + row * (named + 6)
      context.fillText(line, middle + lean(y), y)
    })
  })
  shadeLeft(context, 400, 520)
}

/** The largest bold size up to `most`, down to `least`, at which `text` fits in `lines` lines of `room`. */
function fitLines(context: Context, text: string, room: number, lines: number, most: number, least: number) {
  for (let size = most; size > least; size--) {
    context.font = font(700, size)
    const rows = wrapText(context, text, room, lines + 1)
    if (rows.length <= lines && rows.every((row) => context.measureText(row).width <= room)) return size
  }
  return least
}

/** The arcana: the three colours as the game's discs, each in its own light. */
function drawDiscs(context: Context, colors: readonly ArcanaColor[]) {
  const radius = 98
  const places = [
    [MIDDLE, 200],
    [MIDDLE - 130, 418],
    [MIDDLE + 130, 418],
  ] as const
  colors.forEach((color, at) => {
    const [x, y] = places[at % places.length]!
    glow(context, x, y, radius * 2.1, mix(ARCANA_MARK_TONES[color].glow, NIGHT, 1, 0.55))
  })
  colors.forEach((color, at) => {
    const [x, y] = places[at % places.length]!
    lifted(context, () => disc(context, color, x, y, radius), 30, 12)
  })
}

/** An arcana colour's disc as `ArcanaMark` draws it on its 128 grid: a dark edge, the gold rim, then the colour. */
function disc(context: Context, color: ArcanaColor, x: number, y: number, radius: number) {
  const tone = ARCANA_MARK_TONES[color]
  const unit = radius / 53.5
  const round = (r: number, fill: string | CanvasGradient) => {
    context.beginPath()
    context.arc(x, y, r * unit, 0, Math.PI * 2)
    context.fillStyle = fill
    context.fill()
  }
  round(53.5, "#0a0103")
  context.shadowColor = "transparent"
  const rim = context.createLinearGradient(0, y - 51.5 * unit, 0, y + 51.5 * unit)
  rim.addColorStop(0, ARCANA_DISC_RIM[0])
  rim.addColorStop(0.45, ARCANA_DISC_RIM[1])
  rim.addColorStop(1, ARCANA_DISC_RIM[2])
  round(51.5, rim)
  context.globalAlpha = 0.6
  round(48, "#1c0c08")
  context.globalAlpha = 1
  // The SVG's light: centred at 50% / 60% of the box, reaching 60% of it.
  const lit = { x, y: y + 12.8 * unit, reach: 76.8 * unit }
  const face = context.createRadialGradient(lit.x, lit.y, 0, lit.x, lit.y, lit.reach)
  face.addColorStop(0, tone.glow)
  face.addColorStop(0.6, tone.disc)
  face.addColorStop(1, tone.edge)
  round(47, face)
}

/** The talents: the one most taken in the middle, large, with one on each side, each named with what it is for. */
function drawTrio(context: Context, spells: Extract<SectionScene, { kind: "trio" }>["spells"], image: Picture) {
  const middle = Math.floor(spells.length / 2)
  const places = spells.map((_, at) => {
    const large = at === middle
    return { x: MIDDLE + (at - middle) * 200, y: large ? 240 : 292, size: large ? 216 : 150, large }
  })
  for (const place of places) glow(context, place.x, place.y, place.size * 1.15)
  spells.forEach((spell, at) => {
    const { x, y, size, large } = places[at]!
    lifted(context, () => circle(context, image(spell.icon), x - size / 2, y - size / 2, size))
    context.textAlign = "center"
    context.fillStyle = TEXT
    context.font = font(700, large ? 34 : 28)
    context.fillText(spell.name, x, y + size / 2 + (large ? 50 : 44))
    context.fillStyle = SOFT
    context.font = font(600, large ? 24 : 22)
    context.fillText(spell.tag, x, y + size / 2 + (large ? 86 : 76))
  })
}

/** A portrait in a frame with rounded corners, filling it from the top so the face stays in. */
function portrait(context: Context, image: Image | null, x: number, y: number, width: number, height: number) {
  const shape = () => context.roundRect(x, y, width, height, 18)
  context.save()
  context.beginPath()
  shape()
  context.fillStyle = PANEL
  context.fill()
  context.clip()
  if (image) cover(context, image, x, y, width, height, true)
  context.restore()
  frame(context, shape)
}

/** The skins: the newest few fanned out like a hand of cards, the newest on top with its name. */
function drawFan(context: Context, skins: Extract<SectionScene, { kind: "fan" }>["skins"], image: Picture) {
  const [width, reach, spread] = [214, 470, 14]
  const height = width * PORTRAIT_RATIO
  const pivot = { x: MIDDLE + 20, y: 300 + reach }
  const box = [-width / 2, -reach - height / 2, width, height] as const
  glow(context, MIDDLE, 320, 380)
  // The oldest first, so the newest lies on top, on the right.
  const shown = [...skins].reverse()
  shown.forEach((skin, at) => {
    context.save()
    context.translate(pivot.x, pivot.y)
    context.rotate((at - (shown.length - 1) / 2) * spread * DEGREE)
    lifted(
      context,
      () => {
        context.fillStyle = PANEL
        context.beginPath()
        context.roundRect(...box, 18)
        context.fill()
      },
      28,
      10,
    )
    portrait(context, image(skin.portrait), ...box)
    if (at === shown.length - 1) nameplate(context, skin.name, box)
    // The hero's face in the corner every card leaves in sight.
    if (skin.face) face(context, image(skin.face), box[0] + 12, box[1] + 12, 60)
    context.restore()
  })
}

/** The name across the foot of a card, over a shade that keeps it readable on any art. */
function nameplate(context: Context, name: string, [x, y, width, height]: readonly [number, number, number, number]) {
  const bottom = y + height
  const shade = context.createLinearGradient(0, bottom - 130, 0, bottom)
  shade.addColorStop(0, "rgb(18 20 25 / 0%)")
  shade.addColorStop(1, "rgb(18 20 25 / 92%)")
  context.save()
  context.beginPath()
  context.roundRect(x, y, width, height, 18)
  context.clip()
  context.fillStyle = shade
  context.fillRect(x, bottom - 130, width, 130)
  context.restore()
  context.textAlign = "center"
  context.fillStyle = TEXT
  context.font = font(700, 22)
  const lines = wrapText(context, name, width - 24, 2)
  lines.forEach((line, row) => context.fillText(line, x + width / 2, bottom - 20 - (lines.length - 1 - row) * 28))
}

/**
 * The heroes: portraits as slanted slices side by side, as on the game's pick screen. A portrait is drawn at about its
 * own size from the top, where the face is, and the slices fade into the night below it, so none is blown up blurry.
 */
function drawSlices(context: Context, portraits: readonly (Image | null)[]) {
  const slant = Math.tan(-12 * DEGREE)
  const lean = () => context.transform(1, 0, slant, 1, -slant * (HEIGHT / 2), 0)
  // The last slice ends where its top half still shows the whole face inside the card.
  const [gap, left, right, tall] = [12, 500, WIDTH - 20, 470]
  const width = (right - left - gap * (portraits.length - 1)) / portraits.length
  portraits.forEach((shown, at) => {
    const x = left + at * (width + gap)
    context.save()
    lean()
    context.beginPath()
    context.rect(x, -20, width, HEIGHT + 40)
    context.fillStyle = PANEL
    context.fill()
    context.clip()
    context.setTransform(1, 0, 0, 1, 0, 0)
    // Upright, the slice's middle moves by the slant for every step from the card's middle line; the picture is centred
    // on where it stands at the picture's own middle, and wide enough to fill the slice from top to bottom.
    const top = -10
    const centre = x + width / 2 + slant * (top + tall / 2 - HEIGHT / 2)
    const across = width + Math.abs(slant) * tall
    if (shown) cover(context, shown, centre - across / 2, top, across, tall, true)
    context.restore()
    context.save()
    lean()
    context.strokeStyle = LINE
    context.lineWidth = 2
    context.strokeRect(x, -20, width, HEIGHT + 40)
    context.restore()
  })
  // The slices darken from the faces down until the night takes them, and fade out under the words.
  const foot = context.createLinearGradient(0, HEIGHT * 0.45, 0, HEIGHT * 0.78)
  foot.addColorStop(0, "rgb(18 20 25 / 0%)")
  foot.addColorStop(1, NIGHT)
  context.fillStyle = foot
  context.fillRect(STAGE.x - 80, 0, WIDTH, HEIGHT)
  shadeLeft(context, 440, 600)
}

/** A hero's round face with a dark edge that parts it from whatever lies under it. */
function face(context: Context, picture: Image | null, x: number, y: number, size: number) {
  context.beginPath()
  context.arc(x + size / 2, y + size / 2, size / 2 + 3, 0, Math.PI * 2)
  context.fillStyle = NIGHT
  context.fill()
  circle(context, picture, x, y, size)
}

/**
 * The other pieces of a build around the board: the talent and the enchantments over its right end, an arcana of each
 * color between them, clear of the words.
 */
function drawLoose(
  context: Context,
  { enchantments, spell, arcana }: Extract<SectionScene, { kind: "board" }>["loose"],
  image: Picture,
) {
  const pieces: [url: string | undefined, x: number, y: number, size: number][] = [
    [arcana[0], 912, 116, 84],
    [enchantments[0], 1010, 176, 108],
    [arcana[1], 1098, 104, 92],
    [spell, 1076, 286, 116],
    [arcana[2], 1056, 416, 92],
    [enchantments[1], 1092, 516, 92],
  ]
  for (const [url, x, y, size] of pieces) {
    const picture = url && image(url)
    if (!picture) continue
    if (arcana.includes(url)) context.drawImage(picture, x - size / 2, y - size / 2, size, size)
    else {
      lifted(context, () => {
        context.fillStyle = PANEL
        context.beginPath()
        context.arc(x, y, size / 2, 0, Math.PI * 2)
        context.fill()
      })
      circle(context, picture, x - size / 2, y - size / 2, size)
    }
  }
}

/** A build being put together: the item slots, the first ones filled, the next item dropping into its frame. */
function drawBoard(context: Context, items: readonly (Image | null)[]) {
  const [size, gap, pad, slots] = [124, 26, 28, 6]
  const width = slots * size + (slots - 1) * gap + 2 * pad
  const [x, y] = [SIDE, 332]
  const panel = () => context.roundRect(x, y, width, size + 2 * pad, 28)
  context.beginPath()
  panel()
  context.fillStyle = PANEL
  context.fill()
  frame(context, panel)
  const placed = Math.max(0, items.length - 1)
  const slot = (at: number) => ({ left: x + pad + at * (size + gap), top: y + pad })
  for (let at = 0; at < slots; at++) {
    const { left, top } = slot(at)
    if (at < placed) tile(context, items[at] ?? null, left, top, size, 18)
    else emptySlot(context, left, top, size, at === placed)
  }
  const coming = items[placed]
  if (coming === undefined) return
  // The next item, lifted above its frame and turned a little, with streaks that run down into it.
  const { left, top } = slot(placed)
  for (const [off, length] of [
    [-34, 46],
    [0, 70],
    [34, 46],
  ] as const) {
    const streak = context.createLinearGradient(0, top - 20 - length, 0, top - 8)
    streak.addColorStop(0, "rgb(164 173 186 / 0%)")
    streak.addColorStop(1, "rgb(164 173 186 / 55%)")
    context.strokeStyle = streak
    context.lineWidth = 3
    context.beginPath()
    context.moveTo(left + size / 2 + off, top - 20 - length)
    context.lineTo(left + size / 2 + off, top - 8)
    context.stroke()
  }
  context.save()
  context.translate(left + size / 2 + 22, top + size / 2 - 80)
  context.rotate(9 * DEGREE)
  lifted(
    context,
    () => {
      context.fillStyle = PANEL
      context.beginPath()
      context.roundRect(-size / 2, -size / 2, size, size, 18)
      context.fill()
    },
    26,
    14,
  )
  tile(context, coming, -size / 2, -size / 2, size, 18)
  context.restore()
}

/** A frame waiting for an item: dashed, brighter for the one being filled, a plus in the others. */
function emptySlot(context: Context, left: number, top: number, size: number, next: boolean) {
  context.save()
  context.setLineDash([10, 8])
  context.lineWidth = 2
  context.strokeStyle = next ? SOFT : LINE
  context.beginPath()
  context.roundRect(left + 1, top + 1, size - 2, size - 2, 18)
  context.stroke()
  context.restore()
  if (next) return
  const [cx, cy] = [left + size / 2, top + size / 2]
  context.strokeStyle = LINE
  context.lineWidth = 4
  context.beginPath()
  context.moveTo(cx - 16, cy)
  context.lineTo(cx + 16, cy)
  context.moveTo(cx, cy - 16)
  context.lineTo(cx, cy + 16)
  context.stroke()
}

/** The section's mark on a tile, as the Wiki's menu shows it, standing where a scene would. */
function drawMark(context: Context, mark: GameIconName) {
  // The section's mark drawn large and turned, running off the card's lower edge like a stamp, in its own light.
  const drawn = 440
  const [x, y] = [MIDDLE + 40, HEIGHT / 2 + 40]
  glow(context, x, y - 40, 380)
  context.save()
  context.translate(x, y)
  context.rotate(-14 * DEGREE)
  context.translate(-drawn / 2, -drawn / 2)
  context.scale(drawn / 512, drawn / 512)
  const shape = new Path2D(GAME_ICON_PATHS[mark])
  const fill = context.createLinearGradient(0, 0, 0, 512)
  fill.addColorStop(0, "rgb(164 173 186 / 70%)")
  fill.addColorStop(1, "rgb(164 173 186 / 12%)")
  context.shadowColor = "rgb(0 0 0 / 55%)"
  context.shadowBlur = 40
  context.shadowOffsetY = 18
  context.fillStyle = fill
  context.fill(shape)
  context.restore()
}
