/**
 * Draws a shared build as the picture of its link preview: the hero's artwork on the left, then the whole build in the
 * order the Build page reads it. Chat apps show the picture about 300 pixels wide, so it holds pictures and counts;
 * the names are in the preview's text (`sharedBuildMeta`).
 */
import { createCanvas, GlobalFonts, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import { BUILD_ITEM_SLOTS } from "@aov/ui/lib/build-items"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { localeText } from "@aov/ui/lib/locale-text"
import {
  SHARED_BUILD_CARD,
  type SharedBuild,
  type SharedPiece,
} from "../../src/features/warehouse/build/shared-build.ts"
import { SITE_NAME } from "../../src/lib/seo/page-meta.ts"
import type { PictureReader } from "./pictures.mts"

/** The Wiki's own palette (packages/ui/src/styles/tokens.css); a canvas cannot read the stylesheet. */
const NIGHT = "#121419"
const PANEL = "#20242d"
const LINE = "#363d4a"
const TEXT = "#edeff2"
const SOFT = "#a4adba"
const GOLD = "#e0d2b4"

const { width: WIDTH, height: HEIGHT } = SHARED_BUILD_CARD
const FAMILY = "Be Vietnam Pro"
const JPEG_QUALITY = 88

/** The hero's portrait fills the left of the card and fades into the page's color before the build starts. */
const ART = { width: 402, fadeFrom: 270 }
const MARK = 208
/** Two columns: items over enchantments, the talent over the arcana. */
const LEFT = 436
const RIGHT = 956
const EDGE = 1160
const TOP = 46
const FOOT = 584
const LABEL_HEIGHT = 38
const ITEM = { size: 152, gap: 12, columns: 3 }
const ENCHANTMENT = { y: 438, size: 84, gap: 10, branch: 3, between: 30 }
const TALENT = 112
const ARCANA_Y = 232

/** The font of the Wiki, one file for each script it is split into; the canvas falls through them letter by letter. */
export function registerFonts(directory: string) {
  for (const weight of [600, 700])
    for (const script of ["latin", "vietnamese", "latin-ext"]) {
      const file = `${directory}/be-vietnam-pro-${script}-${weight}-normal.woff2`
      if (!GlobalFonts.registerFromPath(file, `${FAMILY} ${script}`)) throw new Error(`No font at ${file}.`)
    }
}

const font = (weight: 600 | 700, size: number) =>
  `${weight} ${size}px "${FAMILY} latin", "${FAMILY} vietnamese", "${FAMILY} latin-ext"`

/** Draws the card as a JPEG; `mark` is the Wiki's own mark, which stands where a build of no hero has no artwork. */
export async function drawBuild(
  build: SharedBuild,
  locale: string,
  picture: PictureReader,
  mark: Image | null = null,
): Promise<Buffer> {
  const text = localeText(locale)
  const canvas = createCanvas(WIDTH, HEIGHT)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.textBaseline = "alphabetic"
  context.fillStyle = NIGHT
  context.fillRect(0, 0, WIDTH, HEIGHT)

  const load = (url: string | undefined) => (url ? picture(url) : null)
  const icons = (pieces: readonly (SharedPiece | null)[]) => Promise.all(pieces.map((piece) => load(piece?.icon)))
  const [art, items, enchantments, arcana, spell] = await Promise.all([
    load(build.hero?.art),
    icons(build.items),
    icons(build.enchantments),
    icons(build.arcana),
    load(build.spell?.icon),
  ])

  if (!build.hero && mark) context.drawImage(mark, (ART.width - MARK) / 2, 150, MARK, MARK)
  drawHero(context, build, art, text("Build", "Build"))

  label(context, text("Trang bị", "Items"), LEFT, TOP)
  if (build.gold > 0) drawGold(context, build.gold, LEFT + 3 * ITEM.size + 2 * ITEM.gap, TOP)
  for (let at = 0; at < BUILD_ITEM_SLOTS; at++) {
    const x = LEFT + (at % ITEM.columns) * (ITEM.size + ITEM.gap)
    const y = TOP + LABEL_HEIGHT + Math.floor(at / ITEM.columns) * (ITEM.size + ITEM.gap)
    tile(context, items[at] ?? null, x, y, ITEM.size, 18)
  }

  label(context, text("Phụ trợ", "Talent"), RIGHT, TOP)
  circle(context, spell, RIGHT, TOP + LABEL_HEIGHT, TALENT)

  drawEnchantments(context, enchantments, text("Phù hiệu", "Enchantments"))
  drawArcana(context, build, arcana, text("Ngọc", "Arcana"))
  return canvas.encode("jpeg", JPEG_QUALITY)
}

function drawHero(context: SKRSContext2D, build: SharedBuild, art: Image | null, word: string) {
  if (art) {
    const height = (art.height * ART.width) / art.width
    context.drawImage(art, 0, Math.min(0, (HEIGHT - height) / 2), ART.width, Math.max(height, HEIGHT))
    fade(context, context.createLinearGradient(ART.fadeFrom, 0, ART.width - 2, 0), "100%")
    fade(context, context.createLinearGradient(0, HEIGHT - 280, 0, HEIGHT), "94%")
  }
  context.textAlign = "left"
  context.fillStyle = SOFT
  context.font = font(600, 26)
  context.fillText(build.hero ? word : SITE_NAME, 40, HEIGHT - 108)
  context.fillStyle = TEXT
  const name = build.hero?.name ?? word
  fitText(context, name, 700, 64, LEFT - 80)
  context.fillText(name, 38, HEIGHT - 46)
}

/** Lets the artwork go into the page's color along the gradient. */
function fade(context: SKRSContext2D, gradient: CanvasGradient, end: string) {
  gradient.addColorStop(0, "rgb(18 20 25 / 0%)")
  gradient.addColorStop(1, `rgb(18 20 25 / ${end})`)
  context.fillStyle = gradient
  context.fillRect(0, 0, ART.width, HEIGHT)
}

/** Sets the largest size, from `size` down, at which the words fit the width. */
function fitText(context: SKRSContext2D, words: string, weight: 600 | 700, size: number, width: number) {
  for (let at = size; at >= 24; at -= 2) {
    context.font = font(weight, at)
    if (context.measureText(words).width <= width) return
  }
}

function label(context: SKRSContext2D, words: string, x: number, y: number) {
  context.textAlign = "left"
  context.fillStyle = SOFT
  context.font = font(600, 24)
  context.fillText(words, x, y + 20)
}

/** The build's price beside the items it buys, with the game's coin reduced to its ring and star. */
function drawGold(context: SKRSContext2D, gold: number, right: number, y: number) {
  context.textAlign = "right"
  context.fillStyle = GOLD
  context.font = font(700, 26)
  const words = formatGameNumber(gold)
  context.fillText(words, right, y + 20)
  const x = right - context.measureText(words).width - 22
  const middle = y + 11
  context.beginPath()
  context.arc(x, middle, 12, 0, Math.PI * 2)
  context.fillStyle = "#f5e4ba"
  context.fill()
  context.lineWidth = 3
  context.strokeStyle = "#452c1e"
  context.stroke()
  context.beginPath()
  for (let point = 0; point < 8; point++) {
    const reach = point % 2 ? 2.6 : 8
    const angle = (point * Math.PI) / 4 - Math.PI / 2
    context.lineTo(x + Math.cos(angle) * reach, middle + Math.sin(angle) * reach)
  }
  context.closePath()
  context.fillStyle = "#a9742c"
  context.fill()
}

/** A square picture in a rounded frame; an empty slot keeps the frame. */
function tile(context: SKRSContext2D, image: Image | null, x: number, y: number, size: number, radius: number) {
  context.save()
  context.beginPath()
  context.roundRect(x, y, size, size, radius)
  context.fillStyle = PANEL
  context.fill()
  context.clip()
  if (image) context.drawImage(image, x, y, size, size)
  context.restore()
  frame(context, () => context.roundRect(x, y, size, size, radius))
}

function circle(context: SKRSContext2D, image: Image | null, x: number, y: number, size: number) {
  const path = () => context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
  context.save()
  context.beginPath()
  path()
  context.fillStyle = PANEL
  context.fill()
  context.clip()
  if (image) context.drawImage(image, x, y, size, size)
  context.restore()
  frame(context, path)
}

function frame(context: SKRSContext2D, path: () => void) {
  context.beginPath()
  path()
  context.lineWidth = 2
  context.strokeStyle = LINE
  context.stroke()
}

/** Three of the primary branch, a dashed rule, two of the secondary one, as on the Build page's board. */
function drawEnchantments(context: SKRSContext2D, images: readonly (Image | null)[], word: string) {
  const { size, gap, branch, between } = ENCHANTMENT
  const y = ENCHANTMENT.y + LABEL_HEIGHT
  label(context, word, LEFT, ENCHANTMENT.y)
  for (let at = 0; at < 5; at++) {
    const x = LEFT + at * (size + gap) + (at >= branch ? between - gap : 0)
    circle(context, images[at] ?? null, x, y, size)
  }
  const rule = LEFT + branch * (size + gap) - gap + between / 2
  context.save()
  context.beginPath()
  context.setLineDash([7, 6])
  context.moveTo(rule, y + 2)
  context.lineTo(rule, y + size - 2)
  context.lineWidth = 2
  context.strokeStyle = LINE
  context.stroke()
  context.restore()
}

/**
 * Each kind of arcana with how many of it are placed. Up to three stand one under the other with the count beside
 * them, as most pages have one kind of each color; more kinds share a grid with the count underneath.
 */
function drawArcana(context: SKRSContext2D, build: SharedBuild, images: readonly (Image | null)[], word: string) {
  label(context, word, RIGHT, ARCANA_Y)
  const kinds = Math.max(3, build.arcana.length)
  const columns = kinds > 6 ? 3 : kinds > 3 ? 2 : 1
  const rows = Math.ceil(kinds / columns)
  const top = ARCANA_Y + LABEL_HEIGHT
  const cell = { width: (EDGE - RIGHT) / columns, height: (FOOT - top) / rows }
  const beside = columns === 1
  const words = beside ? 40 : columns === 2 ? 28 : 22
  const size = Math.floor(Math.min(cell.width - 8, cell.height - (beside ? 10 : words + 14), 96))

  for (let at = 0; at < kinds; at++) {
    const x = RIGHT + (at % columns) * cell.width + (beside ? 0 : (cell.width - size) / 2 - (columns === 2 ? 4 : 0))
    const y = top + Math.floor(at / columns) * cell.height
    const piece = build.arcana[at]
    if (!piece) {
      circle(context, null, x, y, size)
      continue
    }
    const image = images[at]
    if (image) context.drawImage(image, x, y, size, size)
    context.fillStyle = TEXT
    context.font = font(700, words)
    context.textAlign = beside ? "left" : "center"
    if (beside) context.fillText(`×${piece.count}`, x + size + 16, y + size / 2 + words * 0.35)
    else context.fillText(`×${piece.count}`, x + size / 2, y + size + words)
  }
}
