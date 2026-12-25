/**
 * Draws the site's own card, the picture of every page without one of its own: the logo and the wordmark as the header
 * shows them, over the line that says what the Wiki is, in the card's language. It is drawn when the site is built
 * (scripts/site-cards.mts) from the header's name and logo, so a new name or logo needs no new picture.
 */
import { createCanvas, type Image } from "@napi-rs/canvas"
import { localeText } from "@aov/ui/lib/locale-text"
import { PRODUCT_ABOUT } from "@aov/ui/lib/product-names"
import { SHARE_CARD } from "../../src/lib/share-cards.ts"
import { drawLogo, drawWordmark, fitWordmark } from "./brand.mts"
import { fitText, JPEG_QUALITY, NIGHT, SOFT } from "./canvas.mts"

const { width: WIDTH, height: HEIGHT } = SHARE_CARD
const SIDE = 112
const LOGO = 264
const GAP = 64

export function drawSiteCard(locale: string, logo: Image | null): Promise<Buffer> {
  const canvas = createCanvas(WIDTH, HEIGHT)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.fillStyle = NIGHT
  context.fillRect(0, 0, WIDTH, HEIGHT)

  if (logo) drawLogo(context, logo, SIDE, (HEIGHT - LOGO) / 2, LOGO)
  const x = logo ? SIDE + LOGO + GAP : SIDE
  const width = WIDTH - x - SIDE
  drawWordmark(context, x, HEIGHT / 2 + 4, fitWordmark(context, 108, width))
  const about = localeText(locale)(...PRODUCT_ABOUT.wiki)
  context.textAlign = "left"
  context.fillStyle = SOFT
  fitText(context, about, 600, 40, width, 28)
  context.fillText(about, x, HEIGHT / 2 + 80)
  return canvas.encode("jpeg", JPEG_QUALITY)
}
