/**
 * Draws an armory entry (an item, an enchantment, an arcana or a talent) as the picture of its link preview (ADR-067).
 * Its icon is a small square, smaller than the 200 pixels Facebook asks of a picture, so the card shows it large beside
 * its name and what it gives: fixed stats, a talent's cooldown, or its effect in words when it has no stats.
 */
import { createCanvas, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import { SHARE_CARD, type EntryCard } from "../../src/lib/share-cards.ts"
import { SITE_NAME } from "../../src/lib/seo/page-meta.ts"
import { circle, fitText, font, JPEG_QUALITY, NIGHT, SOFT, TEXT, tile, wrapText } from "./canvas.mts"
import type { PictureReader } from "./pictures.mts"

const { width: WIDTH, height: HEIGHT } = SHARE_CARD
const ICON = { x: 96, size: 360 }
const WORDS = { x: 540, width: 1200 - 540 - 80 }
const MARK = 40

export async function drawEntry(card: EntryCard, picture: PictureReader, mark: Image | null = null): Promise<Buffer> {
  const canvas = createCanvas(WIDTH, HEIGHT)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.fillStyle = NIGHT
  context.fillRect(0, 0, WIDTH, HEIGHT)

  // A soft light behind the icon, so a dark icon still stands off the page.
  const glow = context.createRadialGradient(
    ICON.x + ICON.size / 2,
    HEIGHT / 2,
    40,
    ICON.x + ICON.size / 2,
    HEIGHT / 2,
    330,
  )
  glow.addColorStop(0, "rgb(64 72 90 / 55%)")
  glow.addColorStop(1, "rgb(18 20 25 / 0%)")
  context.fillStyle = glow
  context.fillRect(0, 0, WORDS.x, HEIGHT)

  const icon = card.icon ? await picture(card.icon) : null
  const top = (HEIGHT - ICON.size) / 2
  if (card.tab === "arcana") {
    // An arcana's icon is the stone itself, cut out, as the game shows it.
    if (icon) context.drawImage(icon, ICON.x, top, ICON.size, ICON.size)
    else circle(context, null, ICON.x, top, ICON.size)
  } else if (card.tab === "items") tile(context, icon, ICON.x, top, ICON.size, 40)
  else circle(context, icon, ICON.x, top, ICON.size)

  context.textAlign = "left"
  context.textBaseline = "alphabetic"
  // The words are laid out first, then stood in the middle of the room above the site's name.
  const size = fitText(context, card.name, 700, 76, WORDS.width, 44)
  const name = wrapText(context, card.name, WORDS.width, 2)
  context.font = font(600, 32)
  const room = HEIGHT - 2 * 70 - 60
  const fixed = 30 + name.length * (size + 10) + 24 + card.lines.length * 54
  const said = card.summary
    ? wrapText(context, card.summary, WORDS.width, Math.max(1, Math.min(4, Math.floor((room - fixed) / 46))))
    : []
  let y = 70 + Math.max(0, (room - fixed - said.length * 46) / 2) + 30

  context.fillStyle = SOFT
  context.font = font(600, 30)
  context.fillText(card.part, WORDS.x, y)
  context.fillStyle = TEXT
  context.font = font(700, size)
  for (const line of name) {
    y += size + 10
    context.fillText(line, WORDS.x, y)
  }
  y += 24
  for (const line of card.lines) {
    y += 54
    statLine(context, line, WORDS.x, y)
  }
  context.font = font(600, 32)
  context.fillStyle = SOFT
  for (const line of said) {
    y += 46
    context.fillText(line, WORDS.x, y)
  }

  // The Wiki's mark and name in the corner, as the build card names the site when it has no hero.
  if (mark) context.drawImage(mark, WORDS.x, HEIGHT - 60 - MARK + 8, MARK, MARK)
  context.fillStyle = SOFT
  context.font = font(600, 26)
  context.fillText(SITE_NAME, WORDS.x + (mark ? MARK + 14 : 0), HEIGHT - 60)
  return canvas.encode("jpeg", JPEG_QUALITY)
}

/** A stat line as the Wiki writes it: the amount bright and bold, the stat's name after it in the soft color. */
function statLine(context: SKRSContext2D, line: string, x: number, y: number) {
  const [, amount, stat] = line.match(/^([+\-\u2212]?[\d.,]+%?)\s+(.+)$/) ?? []
  context.fillStyle = TEXT
  context.font = font(700, 36)
  if (!amount || !stat) return context.fillText(line, x, y)
  context.fillText(amount, x, y)
  const after = x + context.measureText(`${amount} `).width
  context.fillStyle = SOFT
  context.font = font(600, 36)
  context.fillText(stat, after, y)
}
