/**
 * Draws the site's own card, the picture of every page without one of its own: the logo and the wordmark as the header
 * shows them, over the line that says what the app is, in the card's language. It is drawn when the site is built
 * (scripts/site-cards.mts, and Stream's own) from the header's name and logo, so a new name or logo needs no new picture.
 * Stream's card stands on Stream's dark page, with its owl as the top bar shows it: the owl carries its own rounded
 * ground, so it needs no frame.
 */
import { readFile } from "node:fs/promises"
import { createCanvas, loadImage, type Image } from "@napi-rs/canvas"
import { localeText } from "@aov/ui/lib/locale-text"
import { PRODUCT_ABOUT } from "@aov/ui/lib/product-names"
import { SHARE_CARD } from "../../src/lib/share-cards.ts"
import { drawLogo, drawWordmark, fitWordmark, STREAM_NIGHT, STREAM_SOFT, type BrandProduct } from "./brand.mts"
import { fitText, JPEG_QUALITY, NIGHT, SOFT } from "./canvas.mts"

const { width: WIDTH, height: HEIGHT } = SHARE_CARD
const SIDE = 112
const LOGO = 264
const GAP = 64

const GROUND: Record<BrandProduct, { page: string; words: string }> = {
  wiki: { page: NIGHT, words: SOFT },
  stream: { page: STREAM_NIGHT, words: STREAM_SOFT },
}

export function drawSiteCard(locale: string, logo: Image | null, product: BrandProduct = "wiki"): Promise<Buffer> {
  const canvas = createCanvas(WIDTH, HEIGHT)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.fillStyle = GROUND[product].page
  context.fillRect(0, 0, WIDTH, HEIGHT)

  const top = (HEIGHT - LOGO) / 2
  if (logo && product === "wiki") drawLogo(context, logo, SIDE, top, LOGO)
  else if (logo) context.drawImage(logo, SIDE, top, LOGO, LOGO)
  const x = logo ? SIDE + LOGO + GAP : SIDE
  const width = WIDTH - x - SIDE
  drawWordmark(context, x, HEIGHT / 2 + 4, fitWordmark(context, 108, width, product), "left", product)
  const about = localeText(locale)(...PRODUCT_ABOUT[product])
  context.textAlign = "left"
  context.fillStyle = GROUND[product].words
  fitText(context, about, 600, 40, width, 28)
  context.fillText(about, x, HEIGHT / 2 + 80)
  return canvas.encode("jpeg", JPEG_QUALITY)
}

/**
 * The logo file as the card draws it. A drawing (SVG) is read at the size it is drawn, so it stays sharp; its own width
 * and height would give a small picture to stretch.
 */
export async function readLogo(file: string): Promise<Image> {
  const bytes = await readFile(file)
  if (!file.endsWith(".svg")) return loadImage(bytes)
  const sized = bytes
    .toString("utf8")
    .replace(/<svg\b[^>]*>/, (tag) =>
      tag.replace(/\s(?:width|height)="[^"]*"/g, "").replace("<svg", `<svg width="${LOGO}" height="${LOGO}"`),
    )
  return loadImage(Buffer.from(sized))
}
