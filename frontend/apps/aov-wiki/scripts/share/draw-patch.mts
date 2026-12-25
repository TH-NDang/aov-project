/**
 * Draws the pictures of links into the patch notes (ADR-087), each telling at a glance what the link opens:
 *
 * - a patch: its name, day and size beside the heroes it changed most, held like a hand of cards;
 * - one part of it, such as its heroes: a scene of the part's own (patch-scenes.mts) with what became of each entry;
 * - one entry: its art beside its name, what kind of change it got and its first changes, old value to new.
 *
 * Chat apps show the picture about 300 pixels wide, so faces and marks carry it; the names are in the link's text.
 */
import { createCanvas, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import { localeText } from "@aov/ui/lib/locale-text"
import type { PatchCard, SharedLine } from "../../src/features/updates/shared-patch.ts"
import { SHARE_CARD } from "../../src/lib/share-cards.ts"
import { drawBrand } from "./brand.mts"
import { cover, fitText, font, JPEG_QUALITY, NIGHT, PANEL, SOFT, TEXT, wrapText } from "./canvas.mts"
import { changeMark, toneOf } from "./change-marks.mts"
import { artOf, glow, hand, lay, night, slices, strew } from "./patch-scenes.mts"
import type { PictureReader } from "./pictures.mts"

const { width: WIDTH, height: HEIGHT } = SHARE_CARD
const SIDE = 64

export async function drawPatch(
  card: PatchCard,
  locale: string,
  picture: PictureReader,
  logo: Image | null = null,
): Promise<Buffer> {
  const canvas = createCanvas(WIDTH, HEIGHT)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.textBaseline = "alphabetic"
  context.fillStyle = NIGHT
  context.fillRect(0, 0, WIDTH, HEIGHT)
  if (card.look === "entry") await drawOne(context, card, locale, picture, logo)
  else if (card.scene === "slices") {
    await slices(context, card, picture)
    banner(context, card, logo)
  } else {
    if (!card.faces.length) lay(context, logo, { x: 890, y: 316, size: 300, turn: -7 }, 60)
    else if (card.scene === "hand") await hand(context, card.faces, picture)
    else await strew(context, card.scene, card.faces, picture)
    words(context, card, logo)
  }
  return canvas.encode("jpeg", JPEG_QUALITY)
}

/** How wide the words beside a scene may be. */
const COLUMN = 452

/** What the card is part of, its title, its day and its counts, down the left of the card. */
function words(context: SKRSContext2D, card: PatchCard, logo: Image | null) {
  const veil = context.createLinearGradient(0, 0, 700, 0)
  veil.addColorStop(0, night(0.94))
  veil.addColorStop(0.6, night(0.78))
  veil.addColorStop(1, night(0))
  context.fillStyle = veil
  context.fillRect(0, 0, 700, HEIGHT)

  context.fillStyle = SOFT
  context.font = font(600, 28)
  let y = 50
  for (const line of wrapText(context, card.over, COLUMN, 2)) {
    y += 36
    context.fillText(line, SIDE, y)
  }
  y += 12
  const { size, lines } = titleLines(context, card.title)
  context.fillStyle = TEXT
  for (const line of lines) {
    y += size * 1.14
    context.fillText(line, SIDE, y)
  }
  if (card.day) {
    y += 54
    context.fillStyle = SOFT
    context.font = font(600, 32)
    context.fillText(card.day, SIDE, y)
  }
  counts(context, card, y + 64)
  drawBrand(context, logo, SIDE, HEIGHT - 48, 28)
}

/** A title on as few lines as leave it large: a long name of a patch takes three smaller ones. */
function titleLines(context: SKRSContext2D, name: string) {
  // A number at the end stays with the word before it, so "part 5" never leaves its 5 on a line of its own.
  const title = name.replace(/ (\S{1,3})$/, "\u00a0$1")
  for (const [size, most] of [
    [80, 2],
    [66, 3],
    [54, 3],
    [46, 4],
  ] as const) {
    context.font = font(700, size)
    const lines = wrapText(context, title, COLUMN, most)
    const whole = lines.join(" ") === title && lines.every((line) => context.measureText(line).width <= COLUMN)
    if (whole || size === 46) return { size, lines }
  }
  throw new Error("A title has a size.")
}

/** The number of entries of each part or kind, side by side while they fit the column, up to three rows. */
function counts(context: SKRSContext2D, card: PatchCard, top: number) {
  let [x, y] = [SIDE, top]
  const facts = [
    ...card.counts.map(({ label, count }) => ({ kind: null, word: label, count })),
    ...card.tallies.map(({ kind, word, count }) => ({ kind, word, count })),
  ].map((fact) => ({ ...fact, word: fact.word.toLowerCase() }))
  for (const { kind, word, count } of facts) {
    context.font = font(700, 40)
    const number = context.measureText(String(count)).width
    context.font = font(600, 30)
    const width = (kind ? 54 : 0) + number + 12 + context.measureText(word).width
    if (x > SIDE && x + width > SIDE + COLUMN) [x, y] = [SIDE, y + 58]
    if (y > HEIGHT - 110) return
    if (kind) changeMark(context, kind, x, y - 35, 44)
    const from = x + (kind ? 54 : 0)
    context.fillStyle = TEXT
    context.font = font(700, 40)
    context.fillText(String(count), from, y)
    context.fillStyle = kind ? toneOf(kind) : SOFT
    context.font = font(600, 30)
    context.fillText(word, from + number + 12, y)
    x += width + 34
  }
}

/** The title over slices that fill the card: one line at the top, with the site's name across from it. */
function banner(context: SKRSContext2D, card: PatchCard, logo: Image | null) {
  const veil = context.createLinearGradient(0, 0, 0, 236)
  veil.addColorStop(0, NIGHT)
  veil.addColorStop(0.42, NIGHT)
  veil.addColorStop(0.7, night(0.72))
  veil.addColorStop(1, night(0))
  context.fillStyle = veil
  context.fillRect(0, 0, WIDTH, 236)
  drawBrand(context, logo, WIDTH - SIDE, 76, 28, "right")
  context.textAlign = "left"
  context.fillStyle = SOFT
  context.font = font(600, 28)
  const over = [card.over, card.day].filter(Boolean).join(", ")
  context.fillText(wrapText(context, over, WIDTH - 2 * SIDE - 250, 1)[0]!, SIDE, 72)
  const size = fitText(context, card.title, 700, 76, WIDTH - 2 * SIDE, 50)
  context.fillStyle = TEXT
  context.fillText(wrapText(context, card.title, WIDTH - 2 * SIDE, 1)[0]!, SIDE, 84 + size)
}

/** A hero's portrait fills the left of the card, cut on a slant; anything else lies there large and a little turned. */
const ART = { top: 478, foot: 404 }
const WORDS = { x: 508, width: WIDTH - 508 - 52 }

function drawArt(context: SKRSContext2D, face: PatchCard["faces"][number], image: Image | null) {
  glow(context, image, 0.2)
  if (face.part !== "hero") {
    const gem = face.part === "arcana"
    lay(context, image, { x: 236, y: 306, size: 356, turn: gem ? 0 : -7 }, face.part === "item" ? 52 : 178, !gem)
    return
  }
  context.save()
  context.beginPath()
  context.moveTo(0, 0)
  context.lineTo(ART.top, 0)
  context.lineTo(ART.foot, HEIGHT)
  context.lineTo(0, HEIGHT)
  context.closePath()
  context.clip()
  context.fillStyle = PANEL
  context.fillRect(0, 0, ART.top, HEIGHT)
  if (image) cover(context, image, 0, 0, ART.top, HEIGHT)
  context.restore()
}

async function drawOne(
  context: SKRSContext2D,
  card: PatchCard,
  locale: string,
  picture: PictureReader,
  logo: Image | null,
) {
  const [face] = card.faces
  if (face) drawArt(context, face, await artOf(picture, face))

  context.fillStyle = SOFT
  context.font = font(600, 28)
  context.fillText(wrapText(context, card.over, WORDS.width, 1)[0]!, WORDS.x, 80)
  const size = fitText(context, card.title, 700, 80, WORDS.width, 46)
  context.fillStyle = TEXT
  context.fillText(wrapText(context, card.title, WORDS.width, 1)[0]!, WORDS.x, 100 + size)
  let y = 100 + size + 58
  if (card.kind) {
    changeMark(context, card.kind.kind, WORDS.x, y - 36, 48)
    context.fillStyle = toneOf(card.kind.kind)
    context.font = font(700, 36)
    context.fillText(card.kind.label, WORDS.x + 62, y)
    const after = WORDS.x + 62 + context.measureText(card.kind.label).width + 28
    if (card.day) {
      context.fillStyle = SOFT
      context.font = font(600, 30)
      context.fillText(card.day, after, y)
    }
  }
  drawLines(context, card, locale, y + 26)
  drawBrand(context, logo, WORDS.x, HEIGHT - 48, 26)
}

/** Where the changes of an entry end, above the site's name. */
const LINES_END = HEIGHT - 94

/** An entry's changes from the top, as many as fit; what is left is counted. */
function drawLines(context: SKRSContext2D, card: PatchCard, locale: string, top: number) {
  const tone = card.kind ? toneOf(card.kind.kind) : TEXT
  let y = top
  for (const [at, line] of card.lines.entries()) {
    const rows = layOut(context, line, tone)
    const height = rows.reduce((sum, row) => sum + row.height, 14)
    const left = card.lines.length - at
    // Room is kept for the count of what does not fit, unless this is the last change.
    if (at > 0 && y + height > LINES_END - (left > 1 ? 40 : 0)) {
      context.font = font(600, 28)
      context.fillStyle = SOFT
      context.fillText(
        localeText(locale)(`+${left} thay đổi`, left === 1 ? "+1 change" : `+${left} changes`),
        WORDS.x,
        y + 40,
      )
      return
    }
    y += 14
    for (const row of rows) {
      y += row.height
      let x = WORDS.x
      for (const { words, face, color } of row.parts) {
        context.font = face
        context.fillStyle = color
        context.fillText(words, x, y - 8)
        x += context.measureText(words).width
      }
    }
  }
}

interface Row {
  height: number
  parts: { words: string; face: string; color: string }[]
}

/** A change on its rows: what it is about, then its values side by side, or one over the other when they are long. */
function layOut(context: SKRSContext2D, line: SharedLine, tone: string): Row[] {
  const rows: Row[] = []
  const about = [line.about, line.label].filter(Boolean).join(", ")
  if (about) {
    const face = font(600, 28)
    context.font = face
    rows.push({ height: 40, parts: [{ words: wrapText(context, about, WORDS.width, 1)[0]!, face, color: SOFT }] })
  }
  if (line.said) {
    const face = font(600, 30)
    context.font = face
    for (const words of wrapText(context, line.said, WORDS.width, 3))
      rows.push({ height: 42, parts: [{ words, face, color: TEXT }] })
  }
  if (line.after === undefined) return rows
  const before = line.before === undefined ? "" : `${line.before} → `
  const size = 36
  context.font = font(700, size)
  if (context.measureText(before + line.after).width <= WORDS.width) {
    const parts = [
      { words: before, face: font(600, size), color: SOFT },
      { words: line.after, face: font(700, size), color: tone },
    ]
    return [...rows, { height: 48, parts }]
  }
  for (const [words, weight, color, largest] of [
    [line.before ?? "", 600, SOFT, 28],
    [`→ ${line.after}`, 700, tone, 32],
  ] as const) {
    if (!words) continue
    const at = fitText(context, words, weight, largest, WORDS.width, 24)
    const face = font(weight, at)
    rows.push({ height: at + 10, parts: [{ words: wrapText(context, words, WORDS.width, 1)[0]!, face, color }] })
  }
  return rows
}
