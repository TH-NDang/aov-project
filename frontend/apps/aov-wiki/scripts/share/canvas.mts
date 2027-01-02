/**
 * What every picture of the share service draws with (ADR-066): the Wiki's palette and font, and the frames its icons
 * stand in. A canvas cannot read the stylesheet, so the colors are the ones of packages/ui/src/styles/tokens.css.
 */
import { fileURLToPath } from "node:url"
import { GlobalFonts, type Image, type SKRSContext2D } from "@napi-rs/canvas"

export const NIGHT = "#121419"
export const PANEL = "#20242d"
export const LINE = "#363d4a"
export const TEXT = "#edeff2"
export const SOFT = "#a4adba"

export const JPEG_QUALITY = 88
const FAMILY = "Be Vietnam Pro"

/** Where the font files are: the image sets SHARE_FONTS_DIR, a checkout has them in the shared package. */
const FONTS_DIR =
  process.env.SHARE_FONTS_DIR ??
  fileURLToPath(new URL("../../../../packages/ui/node_modules/@fontsource/be-vietnam-pro/files", import.meta.url))

/** The font of the Wiki, one file for each script it is split into; the canvas falls through them letter by letter. */
export function registerFonts(directory = FONTS_DIR) {
  for (const weight of [600, 700])
    for (const script of ["latin", "vietnamese", "latin-ext"]) {
      const file = `${directory}/be-vietnam-pro-${script}-${weight}-normal.woff2`
      if (!GlobalFonts.registerFromPath(file, `${FAMILY} ${script}`)) throw new Error(`No font at ${file}.`)
    }
}

export const font = (weight: 600 | 700, size: number) =>
  `${weight} ${size}px "${FAMILY} latin", "${FAMILY} vietnamese", "${FAMILY} latin-ext"`

/** The letters the font has; a name keeps the others on the page, where every script is at hand. */
export const drawable = (words: string) =>
  words
    .replace(/[^\p{Script=Latin}\p{M}0-9 !-/:-@[-`{-~–—…“”‘’×•€]/gu, "")
    .replace(/\s+/g, " ")
    .trim()

/** Sets the largest size, from `size` down to `least`, at which the words fit the width. */
export function fitText(
  context: SKRSContext2D,
  words: string,
  weight: 600 | 700,
  size: number,
  width: number,
  least = 24,
) {
  for (let at = size; at >= least; at -= 2) {
    context.font = font(weight, at)
    if (context.measureText(words).width <= width) return at
  }
  return least
}

/** Breaks words into at most `most` lines of the width in the current font; the last one ends in "…" when cut. */
export function wrapText(context: SKRSContext2D, words: string, width: number, most: number) {
  const lines: string[] = []
  let line = ""
  for (const word of words.split(" ")) {
    const next = line ? `${line} ${word}` : word
    if (context.measureText(next).width <= width || !line) line = next
    else {
      lines.push(line)
      line = word
      if (lines.length === most) break
    }
  }
  if (lines.length < most && line) return [...lines, line]
  let last = lines[most - 1]!
  while (last && context.measureText(`${last}…`).width > width) last = last.slice(0, last.lastIndexOf(" "))
  return [...lines.slice(0, most - 1), `${last}…`]
}

export function label(context: SKRSContext2D, words: string, x: number, y: number) {
  context.textAlign = "left"
  context.fillStyle = SOFT
  context.font = font(600, 24)
  context.fillText(words, x, y + 20)
}

/** Fills a frame with a picture as wide as it is, or wider, keeping its top: where a portrait holds the face. */
export function cover(context: SKRSContext2D, image: Image, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / image.width, height / image.height)
  const [cutWidth, cutHeight] = [width / scale, height / scale]
  context.drawImage(image, (image.width - cutWidth) / 2, 0, cutWidth, cutHeight, x, y, width, height)
}

/** A square picture in a rounded frame; an empty slot keeps the frame. */
export function tile(context: SKRSContext2D, image: Image | null, x: number, y: number, size: number, radius: number) {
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

export function circle(context: SKRSContext2D, image: Image | null, x: number, y: number, size: number) {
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

export function frame(context: SKRSContext2D, path: () => void) {
  context.beginPath()
  path()
  context.lineWidth = 2
  context.strokeStyle = LINE
  context.stroke()
}
