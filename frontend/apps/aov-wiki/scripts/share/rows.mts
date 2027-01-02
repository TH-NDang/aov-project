/**
 * What the rows of a build's picture are made of, for the Wiki's shared builds and for the build of a player in a game
 * on Stream: pieces with their names under or beside them, and the arcana with how many of each.
 */
import type { Image, SKRSContext2D } from "@napi-rs/canvas"
import { drawable, font, LINE, NIGHT, SOFT, TEXT, wrapText } from "./canvas.mts"

/** A row of the picture, drawn at the height it is given. */
export interface Row {
  height: number
  /** Room above it, where it is not the usual one. */
  gap?: number
  /** Whether a name of it had no room to be written whole. */
  cut?: boolean
  draw: (y: number) => void
}

/** Words that may stand on the artwork's edge get the page's color around them. */
export function overArt(context: SKRSContext2D, size: number) {
  context.shadowColor = NIGHT
  context.shadowBlur = size / 3
}

/** Names under their pictures on one or two lines, with the height they all take there. */
export function underneath(
  context: SKRSContext2D,
  names: readonly string[],
  size: number,
  room: number,
  align: "center" | "left" = "center",
) {
  const step = Math.round(size * 1.18)
  context.font = font(600, size)
  const told = names.map((name) => (name ? wrapText(context, name, room, 2) : []))
  const most = Math.max(0, ...told.map((lines) => lines.length))
  return {
    height: most && Math.round(size * 0.5) + most * step,
    cut: told.some((lines) => !!lines.at(-1)?.endsWith("…")),
    draw: (at: number, x: number, y: number) => {
      context.save()
      overArt(context, size)
      context.textAlign = align
      context.fillStyle = align === "left" ? SOFT : TEXT
      context.font = font(600, size)
      told[at]?.forEach((line, on) => context.fillText(line, x, y + size * 1.3 + on * step))
      context.restore()
    },
  }
}

/** A name on one or two lines, which part where one stat of an arcana ends and the next begins. */
function nameLines(context: SKRSContext2D, name: string, room: number) {
  const fits = (words: string) => context.measureText(words).width <= room
  if (fits(name)) return [name]
  const at = name.lastIndexOf("/", name.length - 2) + 1
  const halves = [name.slice(0, at), name.slice(at)]
  return at && halves.every(fits) ? halves : wrapText(context, name, room, 2)
}

/** A name beside its picture, on one or two lines around the picture's middle. */
export function drawBeside(
  context: SKRSContext2D,
  name: string,
  size: number,
  x: number,
  middle: number,
  room: number,
) {
  context.save()
  overArt(context, size)
  context.textAlign = "left"
  context.fillStyle = TEXT
  context.font = font(600, size)
  const lines = nameLines(context, name, room)
  const step = size * 1.28
  lines.forEach((line, at) => context.fillText(line, x, middle + size * 0.36 + (at - (lines.length - 1) / 2) * step))
  context.restore()
}

/** A thin dashed line between what is related, as on the page. */
export function rule(context: SKRSContext2D, from: [number, number], to: [number, number]) {
  context.save()
  context.beginPath()
  context.setLineDash([7, 6])
  context.moveTo(...from)
  context.lineTo(...to)
  context.lineWidth = 2
  context.strokeStyle = LINE
  context.stroke()
  context.restore()
}

/** The clear edge inside an arcana's picture, so that its round stands in line with the rows. */
const ARCANA_EDGE = 0.1

/** An arcana by the stats it gives: its color shows on its picture, and a page takes the last tier alone. */
const arcanaStats = (name: string) => name.replace(/^[^/]*?\bI{1,3}\b[\s:–-]*/u, "") || name

/** Where a row of arcana stands, and an arcana's size, and its size and its name's in two columns. */
export interface ArcanaPlace {
  left: number
  row: number
  arcana: { size: number; named: number; words: number }
}

/** The most kinds of arcana whose names have room. */
const NAMED_ARCANA = 8

/** Each kind of arcana with how many of it are placed; more than six kinds go on over smaller lines. */
export function arcanaRow(
  context: SKRSContext2D,
  arcanas: readonly { name: string; count: number }[],
  images: readonly (Image | null)[],
  { left, row, arcana }: ArcanaPlace,
  withNames: boolean,
): Row[] {
  const kinds = arcanas.length
  if (!kinds) return []
  const named = withNames && kinds <= NAMED_ARCANA
  const lines = named ? Math.ceil(kinds / 2) : Math.min(3, Math.ceil(kinds / 6))
  const columns = named ? 2 : Math.ceil(kinds / lines)
  const cell = named ? row / 2 : Math.min(row / columns, arcana.size * 2.05)
  const size = named ? arcana.named : Math.round(Math.min(arcana.size * [1, 0.86, 0.7][lines - 1]!, cell * 0.52))
  const step = Math.round(size * (named ? 1.28 : 1.16))
  const counts = font(700, Math.round(size * 0.46))
  return [
    {
      height: size + step * (lines - 1),
      draw: (top) => {
        context.save()
        overArt(context, size / 2)
        context.textAlign = "left"
        context.fillStyle = TEXT
        arcanas.forEach((piece, at) => {
          const x = left + (at % columns) * cell - size * ARCANA_EDGE
          const y = top + Math.floor(at / columns) * step
          const image = images[at]
          if (image) context.drawImage(image, x, y, size, size)
          context.font = counts
          context.fillText(`×${piece.count}`, x + size + size * 0.12, y + size * 0.66)
          if (!named) return
          const start = x + size * 2.28
          drawBeside(
            context,
            arcanaStats(drawable(piece.name)),
            arcana.words,
            start,
            y + size / 2,
            left - start + (at % 2 ? row : cell - 12),
          )
        })
        context.restore()
      },
    },
  ]
}
