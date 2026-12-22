/**
 * Draws a lineup of the auto-chess mode as the picture of its link preview (ADR-067): the units in their price colors,
 * a star on the carries, then the factions and classes they make with their counts. Names are in the preview's text.
 */
import { createCanvas, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import { localeText } from "@aov/ui/lib/locale-text"
import { UNIT_COST_COLORS } from "../../src/features/modes/auto-chess-model.ts"
import type { SharedLineup } from "../../src/features/modes/shared-lineup.ts"
import { SITE_NAME } from "../../src/lib/seo/page-meta.ts"
import { SHARE_CARD } from "../../src/lib/share-cards.ts"
import { fitText, font, JPEG_QUALITY, LINE, NIGHT, PANEL, SOFT, TEXT } from "./canvas.mts"
import type { PictureReader } from "./pictures.mts"

const { width: WIDTH, height: HEIGHT } = SHARE_CARD
const SIDE = 60
const ROW = 6
const GAP = 14
const STAR = "#f2b440"
const MOST_TRAITS = 7

export async function drawLineup(
  lineup: SharedLineup,
  locale: string,
  picture: PictureReader,
  mark: Image | null = null,
): Promise<Buffer> {
  const text = localeText(locale)
  const canvas = createCanvas(WIDTH, HEIGHT)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.fillStyle = NIGHT
  context.fillRect(0, 0, WIDTH, HEIGHT)

  const traits = lineup.traits.slice(0, MOST_TRAITS)
  const [portraits, icons] = await Promise.all([
    Promise.all(lineup.units.map((unit) => (unit.portrait ? picture(unit.portrait) : null))),
    Promise.all(traits.map((trait) => (trait.icon ? picture(trait.icon) : null))),
  ])

  context.textAlign = "left"
  context.textBaseline = "alphabetic"
  context.fillStyle = SOFT
  context.font = font(600, 26)
  context.fillText(text("Đội hình", "Lineup"), SIDE, 66)
  context.fillStyle = TEXT
  fitText(context, lineup.mode.name, 700, 46, 760, 30)
  context.fillText(lineup.mode.name, SIDE, 116)
  if (mark) context.drawImage(mark, WIDTH - SIDE - 40, 82, 40, 40)
  context.fillStyle = SOFT
  context.font = font(600, 26)
  context.textAlign = "right"
  context.fillText(SITE_NAME, WIDTH - SIDE - (mark ? 54 : 0), 112)

  // One row holds six; more go on two rows of nearly the same length, with smaller pictures.
  const count = lineup.units.length
  const rows = count > ROW ? 2 : 1
  const size = rows === 2 ? 150 : 166
  const first = Math.ceil(count / rows)
  lineup.units.forEach((unit, at) => {
    const row = at < first ? 0 : 1
    const inRow = row === 0 ? first : count - first
    const width = inRow * size + (inRow - 1) * GAP
    const x = SIDE + (WIDTH - 2 * SIDE - width) / 2 + (at - row * first) * (size + GAP)
    const y = (rows === 2 ? 150 : 190) + row * (size + GAP)
    portrait(context, portraits[at] ?? null, x, y, size, UNIT_COST_COLORS[unit.cost] ?? LINE)
    if (unit.carry) star(context, x + size - 18, y + 18)
  })

  drawTraits(context, traits, icons)
  return canvas.encode("jpeg", JPEG_QUALITY)
}

function portrait(context: SKRSContext2D, image: Image | null, x: number, y: number, size: number, color: string) {
  context.save()
  context.beginPath()
  context.roundRect(x, y, size, size, 16)
  context.fillStyle = PANEL
  context.fill()
  context.clip()
  if (image) context.drawImage(image, x, y, size, size)
  context.restore()
  context.beginPath()
  context.roundRect(x + 2, y + 2, size - 4, size - 4, 14)
  context.lineWidth = 4
  context.strokeStyle = color
  context.stroke()
}

/** The carry's mark: a five-pointed star in the game's gold, on a dark disc so it reads over any picture. */
function star(context: SKRSContext2D, x: number, y: number) {
  context.beginPath()
  context.arc(x, y, 20, 0, Math.PI * 2)
  context.fillStyle = NIGHT
  context.fill()
  context.beginPath()
  for (let point = 0; point < 10; point++) {
    const radius = point % 2 ? 6.5 : 15
    const angle = -Math.PI / 2 + (point * Math.PI) / 5
    context.lineTo(x + radius * Math.cos(angle), y + radius * Math.sin(angle))
  }
  context.closePath()
  context.fillStyle = STAR
  context.fill()
}

/**
 * The factions and classes in a row along the foot: those that reach a tier bright, the others muted. Each is its icon
 * and its count; one without an icon is written by name. What does not fit the row is left out.
 */
function drawTraits(context: SKRSContext2D, traits: SharedLineup["traits"], icons: readonly (Image | null)[]) {
  const y = HEIGHT - 92
  let x = SIDE
  context.textAlign = "left"
  for (const [at, trait] of traits.entries()) {
    const icon = icons[at]
    const count = String(trait.count)
    context.font = font(600, 26)
    const name = icon ? 0 : context.measureText(trait.name).width + 12
    context.font = font(700, 30)
    const width = (icon ? 62 : 20 + name) + context.measureText(count).width
    if (x + width > WIDTH - SIDE) break
    context.globalAlpha = trait.reached ? 1 : 0.45
    context.beginPath()
    if (icon) context.arc(x + 26, y + 26, 26, 0, Math.PI * 2)
    else context.roundRect(x, y, width + 20, 52, 26)
    context.fillStyle = PANEL
    context.fill()
    if (icon) context.drawImage(icon, x + 6, y + 6, 40, 40)
    else {
      context.font = font(600, 26)
      context.fillStyle = SOFT
      context.fillText(trait.name, x + 20, y + 35)
      context.font = font(700, 30)
    }
    context.fillStyle = trait.reached ? TEXT : SOFT
    context.fillText(count, x + (icon ? 62 : 20 + name), y + 37)
    x += width + 34
  }
  context.globalAlpha = 1
}
