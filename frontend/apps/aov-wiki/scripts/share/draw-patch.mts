/**
 * Draws the pictures of links into the patch notes (ADR-087), each telling at a glance what the link opens:
 *
 * - a patch: its name and day over the portraits of the heroes it changed most, each with the mark of its change;
 * - one part of it, such as its heroes: every entry of the part as a small picture with that mark and its name;
 * - one entry: its art beside its name, what kind of change it got and its first changes, old value to new.
 *
 * Chat apps show the picture about 300 pixels wide, so faces and marks carry it; the names are in the text as well.
 */
import { createCanvas, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import { localeText } from "@aov/ui/lib/locale-text"
import type { PatchCard, SharedLine } from "../../src/features/updates/shared-patch.ts"
import { SHARE_CARD } from "../../src/lib/share-cards.ts"
import { drawBrand } from "./brand.mts"
import {
  circle,
  cover,
  fitText,
  font,
  frame,
  JPEG_QUALITY,
  NIGHT,
  PANEL,
  SOFT,
  TEXT,
  tile,
  wrapText,
} from "./canvas.mts"
import { changeMark, toneOf } from "./change-marks.mts"
import type { PictureReader } from "./pictures.mts"

const { width: WIDTH, height: HEIGHT } = SHARE_CARD
const SIDE = 64
const ROOM = WIDTH - 2 * SIDE
const FOOT = HEIGHT - 44

type Face = PatchCard["faces"][number]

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
  else {
    const top = head(context, card, logo)
    if (card.look === "patch") await drawLeads(context, card.faces, picture, top)
    else await drawAll(context, card.faces, picture, top)
  }
  return canvas.encode("jpeg", JPEG_QUALITY)
}

/** What the card is part of and the site's name, then the title with its facts under it; gives back where they end. */
function head(context: SKRSContext2D, card: PatchCard, logo: Image | null) {
  drawBrand(context, logo, WIDTH - SIDE, 84, 28, "right")
  context.textAlign = "left"
  context.fillStyle = SOFT
  context.font = font(600, 30)
  context.fillText(wrapText(context, card.over, ROOM - 260, 1)[0]!, SIDE, 84)

  const size = fitText(context, card.title, 700, 68, ROOM, 50)
  const title = wrapText(context, card.title, ROOM, 2)
  context.fillStyle = TEXT
  let y = 100
  for (const line of title) {
    y += size + 6
    context.fillText(line, SIDE, y)
  }
  y += 54
  // Four kinds of change beside a day can be wider than the card: the row is measured first, then drawn to fit.
  facts(context, card, y, Math.min(1, ROOM / facts(context, card, y, 1, false)))
  return y
}

/** The day, the number of entries in each part and of each kind of change, on one row; gives back its width. */
function facts(context: SKRSContext2D, card: PatchCard, y: number, scale: number, drawn = true) {
  let x = SIDE
  let gap = 0
  const fact = (words: string, color: string, weight: 600 | 700, after: number) => {
    context.font = font(weight, 32 * scale)
    context.fillStyle = color
    if (drawn) context.fillText(words, x, y)
    x += context.measureText(words).width + after * scale
    gap = after * scale
  }
  if (card.day) fact(card.day, TEXT, 700, 40)
  for (const { label, count } of card.counts) {
    fact(label, SOFT, 600, 12)
    fact(String(count), TEXT, 700, 34)
  }
  for (const { kind, word, count } of card.tallies) {
    if (drawn) changeMark(context, kind, x, y - 32 * scale, 42 * scale)
    x += 52 * scale
    fact(word, toneOf(kind), 700, 12)
    fact(String(count), TEXT, 700, 34)
  }
  return x - gap - SIDE
}

/** A picture cut to a rounded frame from its top, where a portrait holds the face. */
function plate(context: SKRSContext2D, image: Image | null, x: number, y: number, width: number, height: number) {
  context.save()
  context.beginPath()
  context.roundRect(x, y, width, height, 18)
  context.fillStyle = PANEL
  context.fill()
  context.clip()
  if (image) cover(context, image, x, y, width, height)
  const shade = context.createLinearGradient(0, y + height * 0.55, 0, y + height)
  shade.addColorStop(0, "rgb(18 20 25 / 0%)")
  shade.addColorStop(1, "rgb(18 20 25 / 92%)")
  context.fillStyle = shade
  context.fillRect(x, y, width, height)
  context.restore()
  frame(context, () => context.roundRect(x, y, width, height, 18))
}

/** Writes a name in the middle of a picture's width, smaller or cut short where it is too long. */
function nameUnder(context: SKRSContext2D, name: string, x: number, y: number, width: number, size: number) {
  fitText(context, name, 700, size, width, Math.min(size, 20))
  context.fillStyle = TEXT
  context.textAlign = "center"
  context.fillText(wrapText(context, name, width, 1)[0]!, x + width / 2, y)
  context.textAlign = "left"
}

/** The heroes a reader looks for first as portraits along the foot; a patch without heroes shows its items. */
async function drawLeads(context: SKRSContext2D, faces: readonly Face[], picture: PictureReader, top: number) {
  const heroes = faces.filter((face) => face.part === "hero")
  if (!heroes.length) return drawAll(context, faces, picture, top)
  const shown = heroes.slice(0, 6)
  const gap = 16
  const width = Math.min(212, (ROOM - gap * (shown.length - 1)) / shown.length)
  const y = top + 40
  const height = FOOT - y
  const art = await Promise.all(shown.map((face) => artOf(picture, face)))
  shown.forEach((face, at) => {
    const x = SIDE + at * (width + gap)
    plate(context, art[at]!, x, y, width, height)
    changeMark(context, face.kind, x + 12, y + 12, 48)
    nameUnder(context, face.name, x + 8, y + height - 20, width - 16, 30)
  })
}

const read = (picture: PictureReader, url: string | undefined) => (url ? picture(url) : Promise.resolve(null))

/** The art of an entry; its small picture where the art cannot be read. */
const artOf = async (picture: PictureReader, { art, image }: Face) =>
  (await read(picture, art)) ?? (await read(picture, image))

/** The size at which every picture fits in its rows: the number of rows that leaves them largest. */
function grid(count: number, height: number, name: number, gap: number) {
  let best = { size: 0, columns: 1 }
  for (let rows = 1; rows <= 4; rows++) {
    const columns = Math.ceil(count / rows)
    const size = Math.min(
      (ROOM - gap * (columns - 1)) / columns,
      (height - gap * (rows - 1)) / rows - name,
      name ? 250 : 150,
    )
    if (size > best.size) best = { size: Math.floor(size), columns }
  }
  return best
}

const LEAST_NAMED = 84
const LEAST = 72
/** The rows of a part with more entries than fit at the least size, as large as their height lets them be. */
const MOST_ROWS = 3

/** Every entry of a part in rows, named while there is room for names; the ones past the last row are counted. */
async function drawAll(context: SKRSContext2D, faces: readonly Face[], picture: PictureReader, top: number) {
  const gap = 14
  const y = top + 40
  const height = FOOT - y
  const named = grid(faces.length, height, 36, gap)
  const withNames = named.size >= LEAST_NAMED
  let { size, columns } = withNames ? named : grid(faces.length, height, 0, gap)
  let shown = faces
  if (size < LEAST) {
    const rows = Math.min(MOST_ROWS, Math.floor((height + gap) / (LEAST + gap)))
    columns = Math.ceil((ROOM + gap) / ((height + gap) / rows))
    size = Math.floor((ROOM + gap) / columns) - gap
    shown = faces.slice(0, columns * rows - 1)
  }
  const images = await Promise.all(shown.map((face) => read(picture, face.image)))
  const step = size + gap
  const place = (at: number) => ({
    x: SIDE + (at % columns) * step,
    y: y + Math.floor(at / columns) * (step + (withNames ? 36 : 0)),
  })
  shown.forEach((face, at) => {
    const spot = place(at)
    if (face.part === "hero" || face.part === "item") tile(context, images[at]!, spot.x, spot.y, size, size * 0.16)
    else circle(context, images[at]!, spot.x, spot.y, size)
    const mark = Math.max(26, Math.round(size * 0.3))
    changeMark(context, face.kind, spot.x + size - mark + 6, spot.y - 6, mark, NIGHT)
    if (withNames) nameUnder(context, face.name, spot.x - 5, spot.y + size + 28, size + 10, 24)
  })
  if (shown.length === faces.length) return
  const last = place(shown.length)
  tile(context, null, last.x, last.y, size, size * 0.16)
  nameUnder(context, `+${faces.length - shown.length}`, last.x, last.y + size / 2 + 9, size, 26)
}

/** An entry's art fills the left of the card and fades into its ground before the words start. */
const ART = { width: 440, fadeFrom: 290 }
const WORDS = { x: 480, width: WIDTH - 480 - 56 }

async function drawOne(
  context: SKRSContext2D,
  card: PatchCard,
  locale: string,
  picture: PictureReader,
  logo: Image | null,
) {
  const [face] = card.faces
  const image = face ? await artOf(picture, face) : null
  if (face?.part === "hero") {
    if (image) cover(context, image, 0, 0, ART.width, HEIGHT)
    const fade = context.createLinearGradient(ART.fadeFrom, 0, ART.width, 0)
    fade.addColorStop(0, "rgb(18 20 25 / 0%)")
    fade.addColorStop(1, NIGHT)
    context.fillStyle = fade
    context.fillRect(ART.fadeFrom, 0, ART.width - ART.fadeFrom + 1, HEIGHT)
  } else {
    const [size, x] = [312, 92]
    const y = (HEIGHT - size) / 2
    if (face?.part === "item") tile(context, image, x, y, size, 36)
    else if (face?.part === "arcana" && image) context.drawImage(image, x, y, size, size)
    else circle(context, image, x, y, size)
  }

  context.textAlign = "left"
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
