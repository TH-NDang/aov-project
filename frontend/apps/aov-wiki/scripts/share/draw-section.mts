/**
 * Draws a section's page (the heroes, the arcana, the talents…) as the picture of its link preview (ADR-067): the
 * section's name over the game's, what it holds, then a few of its own entries as the Wiki shows them. A section the
 * catalog has no pictures of shows its mark from the Wiki's menu instead.
 */
import { GAME_ICON_PATHS, type GameIconName } from "@aov/ui/lib/game-icon-paths"
import { createCanvas, Path2D, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import { SHARE_CARD } from "../../src/lib/share-cards.ts"
import { drawBrand } from "./brand.mts"
import { circle, fitText, font, frame, JPEG_QUALITY, NIGHT, PANEL, SOFT, TEXT, tile, wrapText } from "./canvas.mts"
import type { PictureReader } from "./pictures.mts"
import type { SectionCard, SectionPicture } from "./section-card.mts"

const { width: WIDTH, height: HEIGHT } = SHARE_CARD
const SIDE = 72
/** Where the pictures stand: the right part of the card, as wide as it is tall. */
const PICTURES = { x: 548, width: 1200 - 548 - SIDE, top: 60, bottom: HEIGHT - 60 }
const GAP = 22
/** The portraits of heroes and skins as the API gives them. */
const PORTRAIT_RATIO = 436 / 278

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

  const images = await Promise.all(card.pictures.map((shown) => picture(shown.url)))
  if (card.pictures.length > 0) drawPictures(context, card.pictures, images)
  else drawMark(context, card.mark)
  drawWords(context, card, PICTURES.x - SIDE - 56)
  drawBrand(context, logo, SIDE, HEIGHT - 60, 26)
  return canvas.encode("jpeg", JPEG_QUALITY)
}

/** The game, the section's name, then what it holds, stood in the middle of the room above the site's name. */
function drawWords(context: SKRSContext2D, card: SectionCard, width: number) {
  context.textAlign = "left"
  context.textBaseline = "alphabetic"
  const size = fitText(context, card.name, 700, 88, width, 52)
  const name = wrapText(context, card.name, width, 2)
  context.font = font(600, 30)
  const about = wrapText(context, card.about, width, 5)
  const room = HEIGHT - 2 * 60 - 70
  const height = 30 + name.length * (size + 8) + 20 + about.length * 44
  let y = 60 + Math.max(0, (room - height) / 2) + 30

  context.fillStyle = SOFT
  context.font = font(600, 30)
  context.fillText(card.game, SIDE, y)
  context.fillStyle = TEXT
  context.font = font(700, size)
  for (const line of name) {
    y += size + 8
    context.fillText(line, SIDE, y)
  }
  y += 20
  context.fillStyle = SOFT
  context.font = font(600, 30)
  for (const line of about) {
    y += 44
    context.fillText(line, SIDE, y)
  }
}

/** A soft light behind the right part of the card, so dark pictures still stand off the page. */
function drawGlow(context: SKRSContext2D, x: number, y: number) {
  const glow = context.createRadialGradient(x, y, 60, x, y, 420)
  glow.addColorStop(0, "rgb(64 72 90 / 45%)")
  glow.addColorStop(1, "rgb(18 20 25 / 0%)")
  context.fillStyle = glow
  context.fillRect(PICTURES.x - 120, 0, WIDTH - PICTURES.x + 120, HEIGHT)
}

/** The section's mark on a tile, as the Wiki's menu shows it, standing where the pictures would. */
function drawMark(context: SKRSContext2D, mark: GameIconName) {
  const size = 320
  const x = PICTURES.x + (PICTURES.width - size) / 2
  const y = (HEIGHT - size) / 2
  drawGlow(context, x + size / 2, y + size / 2)
  const shape = () => context.roundRect(x, y, size, size, 56)
  context.beginPath()
  shape()
  context.fillStyle = PANEL
  context.fill()
  frame(context, shape)
  const drawn = 184
  context.save()
  context.translate(x + (size - drawn) / 2, y + (size - drawn) / 2)
  context.scale(drawn / 512, drawn / 512)
  context.fillStyle = SOFT
  context.fill(new Path2D(GAME_ICON_PATHS[mark]))
  context.restore()
}

/** Squares in rows of four, or portraits in rows of four, centred in their part of the card. */
function drawPictures(context: SKRSContext2D, pictures: readonly SectionPicture[], images: readonly (Image | null)[]) {
  const portraits = pictures.every((shown) => shown.shape === "portrait")
  const columns = 4
  const rows = Math.ceil(pictures.length / columns)
  const width = (PICTURES.width - (columns - 1) * GAP) / columns
  const height = portraits ? width * PORTRAIT_RATIO : width
  const whole = rows * height + (rows - 1) * GAP
  const top = PICTURES.top + Math.max(0, (PICTURES.bottom - PICTURES.top - whole) / 2)

  drawGlow(context, PICTURES.x + PICTURES.width / 2, top + whole / 2)

  pictures.forEach((shown, at) => {
    const row = Math.floor(at / columns)
    const inRow = Math.min(columns, pictures.length - row * columns)
    const left = PICTURES.x + ((columns - inRow) * (width + GAP)) / 2
    const x = left + (at - row * columns) * (width + GAP)
    const y = top + row * (height + GAP)
    const image = images[at] ?? null
    if (shown.shape === "portrait") portrait(context, image, x, y, width, height)
    else if (shown.shape === "tile") tile(context, image, x, y, width, 22)
    else if (shown.shape === "circle") circle(context, image, x, y, width)
    // An arcana's icon is the stone itself, cut out, as the game shows it.
    else if (image) context.drawImage(image, x + width * 0.04, y + width * 0.04, width * 0.92, width * 0.92)
    else circle(context, null, x, y, width)
  })
}

/** A portrait in a frame with rounded corners, filling it from the top so the face stays in. */
function portrait(context: SKRSContext2D, image: Image | null, x: number, y: number, width: number, height: number) {
  const shape = () => context.roundRect(x, y, width, height, 16)
  context.save()
  context.beginPath()
  shape()
  context.fillStyle = PANEL
  context.fill()
  context.clip()
  if (image) {
    const scale = Math.max(width / image.width, height / image.height)
    context.drawImage(image, x + (width - image.width * scale) / 2, y, image.width * scale, image.height * scale)
  }
  context.restore()
  frame(context, shape)
}
