/**
 * The site's logo and name as every drawn picture shows them: the look of the header (the logo in its rounded square,
 * then the wordmark of PublicAppWordmark), read from the same name and logo files, so a new name or logo reaches the
 * pictures with no change here. Stream's own card writes Stream's name in the inks of Stream's top bar.
 */
import type { Image, SKRSContext2D } from "@napi-rs/canvas"
import { PRODUCT_WORDS, SITE_BRAND } from "@aov/ui/lib/product-names"
import { font, tile } from "./canvas.mts"

/** --aov-brand-wiki-ink and --aov-brand-wiki-accent of tokens.css; `pnpm lint` keeps them equal. */
export const BRAND_INK = "#f5e6cc"
export const BRAND_ACCENT = "#e5b566"
/**
 * Stream's dark theme: its ink and accent (--aov-stream-snow, --aov-stream-lavender), its page (--aov-stream-night)
 * and its quiet words (--aov-stream-text-muted); `pnpm lint` keeps them equal to tokens.css.
 */
export const STREAM_INK = "#eeeef0"
export const STREAM_ACCENT = "#b6b9e7"
export const STREAM_NIGHT = "#101012"
export const STREAM_SOFT = "#9e9ea1"
/** The colors of the two sides of a game on Stream (--aov-stream-blue, --aov-stream-red). */
export const STREAM_BLUE = "#6fa8ff"
export const STREAM_RED = "#ff5a5f"
const STREAM_MIST = "#f6f6f7"
const STREAM_GRAPHITE = "#232325"
/** The light ground Stream's dark page puts under a logo drawn for one (--hub-logo-paper of stream.css). */
export const STREAM_PAPER = mix(STREAM_MIST, STREAM_GRAPHITE, 0.84)

/** The apps whose name a picture can carry. */
export type BrandProduct = "wiki" | "stream"

const INKS: Record<BrandProduct, { ink: string; accent: string }> = {
  wiki: { ink: BRAND_INK, accent: BRAND_ACCENT },
  stream: { ink: STREAM_INK, accent: STREAM_ACCENT },
}

/** The header's logo is 32 pixels with corners of 6 (--aov-radius-control), beside a wordmark of 19. */
const LOGO_CORNER = 6 / 32
const LOGO_SCALE = 32 / 19
const LOGO_GAP = 0.5

/** The wordmark's two parts and the space between them, as public-app-brand.css sets them, in ems. */
const parts = (product: BrandProduct) =>
  [
    { words: SITE_BRAND, weight: 700, spacing: -0.03 },
    { words: PRODUCT_WORDS[product], weight: 600, spacing: -0.01 },
  ] as const
const PART_GAP = 0.22

type Align = "left" | "right"
type Part = ReturnType<typeof parts>[number]

function setPart(context: SKRSContext2D, part: Part, size: number) {
  context.font = font(part.weight, size)
  context.letterSpacing = `${part.spacing * size}px`
}

function partWidths(context: SKRSContext2D, size: number, product: BrandProduct) {
  context.save()
  const widths = parts(product).map((part) => {
    setPart(context, part, size)
    return context.measureText(part.words).width
  })
  context.restore()
  return widths
}

/** The wordmark's width at a size. */
export function wordmarkWidth(context: SKRSContext2D, size: number, product: BrandProduct = "wiki") {
  return partWidths(context, size, product).reduce((sum, width) => sum + width, PART_GAP * size)
}

/** The largest size, up to `size`, at which the wordmark fits the width. */
export function fitWordmark(context: SKRSContext2D, size: number, width: number, product: BrandProduct = "wiki") {
  const wide = wordmarkWidth(context, size, product)
  return wide <= width ? size : Math.floor((size * width) / wide)
}

/** Two "#rrggbb" colors mixed as CSS color-mix does in sRGB, `share` of the first. */
function mix(first: string, second: string, share: number) {
  const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
  const [one, two] = [channels(first), channels(second)]
  return `rgb(${one.map((value, at) => Math.round(value * share + two[at]! * (1 - share))).join(" ")})`
}

/**
 * The site's name as the header's wordmark writes it: the brand bold in the ink, then the product's word in the accent
 * with a light sheen towards the ink. It starts at `x`, or ends there when `align` is "right".
 */
export function drawWordmark(
  context: SKRSContext2D,
  x: number,
  baseline: number,
  size: number,
  align: Align = "left",
  product: BrandProduct = "wiki",
) {
  const widths = partWidths(context, size, product)
  const whole = widths.reduce((sum, width) => sum + width, PART_GAP * size)
  const { ink, accent } = INKS[product]
  let at = align === "right" ? x - whole : x
  context.save()
  context.textAlign = "left"
  context.textBaseline = "alphabetic"
  parts(product).forEach((part, index) => {
    setPart(context, part, size)
    if (index === 0) context.fillStyle = ink
    else {
      const sheen = context.createLinearGradient(at, 0, at + widths[index]!, 0)
      sheen.addColorStop(0.35, accent)
      sheen.addColorStop(1, mix(accent, ink, 0.55))
      context.fillStyle = sheen
    }
    context.fillText(part.words, at, baseline)
    at += widths[index]! + PART_GAP * size
  })
  context.restore()
}

/** The logo in its rounded square with the grey line of every frame, as the header shows it. */
export function drawLogo(context: SKRSContext2D, logo: Image, x: number, y: number, size: number) {
  tile(context, logo, x, y, size, size * LOGO_CORNER)
}

/**
 * The logo and the wordmark side by side, as the header's brand, starting at `x` or ending there when `align` is
 * "right". `baseline` is the wordmark's; the logo stands centred on its letters. Without the logo file the wordmark
 * stands alone.
 */
export function drawBrand(
  context: SKRSContext2D,
  logo: Image | null,
  x: number,
  baseline: number,
  size: number,
  align: Align = "left",
) {
  const side = Math.round(size * LOGO_SCALE)
  const room = logo ? side + Math.round(size * LOGO_GAP) : 0
  const start = align === "right" ? x - wordmarkWidth(context, size) - room : x
  if (logo) drawLogo(context, logo, start, Math.round(baseline - size * 0.36 - side / 2), side)
  drawWordmark(context, start + room, baseline, size)
}
