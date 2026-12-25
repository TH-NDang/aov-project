import { LIMIT, pace, slot } from "@/model/fit"
import { loudest, readPeaks } from "@/model/peaks"
import { dubOf, takeOf, type Lang, type Project } from "@/model/project"
import { clock } from "@/model/words"

export const RULER = 22
const BAR = 3
const FOOT = 6

const INKS = ["original", "outside", "dub", "over", "words", "line"] as const
export type Inks = Record<(typeof INKS)[number], string>

/** The colours of the theme on screen, read from the marks inside the canvas. */
export function readInks(canvas: HTMLCanvasElement): Inks {
  return Object.fromEntries(
    INKS.map((name) => [name, getComputedStyle(canvas.querySelector(`.dub-ink-${name}`)!).color]),
  ) as Inks
}

const STEPS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600]

type View = { project: Project; lang: Lang; left: number; scale: number; inks: Inks }

/**
 * The two voices back to back: above the middle the one that was, below it the new one in the same time. Where the new
 * voice runs past its place, it is drawn in the colour of a fault.
 */
export function drawTimeline(canvas: HTMLCanvasElement, { project, lang, left, scale, inks }: View) {
  const { clientWidth: width, clientHeight: height } = canvas
  const ratio = devicePixelRatio
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }
  const pen = canvas.getContext("2d")!
  pen.setTransform(ratio, 0, 0, ratio, 0, 0)
  pen.clearRect(0, 0, width, height)
  const middle = RULER + 4 + (height - RULER - 4 - FOOT) / 2
  const tall = (height - RULER - 4 - FOOT) / 2 - 5

  drawRuler(pen, width, left, scale, project.duration, inks)

  // The bars keep their places in time while the view moves, so they never shimmer.
  const first = Math.floor(left / BAR) * BAR
  const peaks = readPeaks(project.peaks)
  let next = 0
  for (let x = first; x < left + width; x += BAR) {
    const from = x / scale
    if (from > project.duration) break
    while (project.lines[next] && project.lines[next]!.end < from) next++
    const line = project.lines[next]
    pen.fillStyle = line && from >= line.start - 0.05 ? inks.original : inks.outside
    const high = Math.max(1, loudest(peaks, from, (x + BAR) / scale) * tall)
    pen.fillRect(x - left, middle - 1 - high, BAR - 1, high)
  }

  project.lines.forEach((line, index) => {
    const take = takeOf(dubOf(project, lang, line.id))
    if (!take) return
    const room = slot(project.lines, index, project.duration)
    const quick = pace(take.duration, room)
    const lasts = take.duration / quick
    const start = line.start * scale
    if (start > left + width || (line.start + lasts) * scale < left) return
    const said = readPeaks(take.peaks)
    for (let x = Math.ceil(start / BAR) * BAR; x < start + lasts * scale; x += BAR) {
      const at = x / scale - line.start
      pen.fillStyle = take.duration / room > LIMIT && at > room ? inks.over : inks.dub
      const high = Math.max(1, loudest(said, at * quick, (at + BAR / scale) * quick) * tall)
      pen.fillRect(x - left, middle + 1, BAR - 1, high)
    }
  })
}

function drawRuler(pen: CanvasRenderingContext2D, width: number, left: number, scale: number, end: number, inks: Inks) {
  const step = STEPS.find((seconds) => seconds * scale >= 64) ?? 1200
  pen.font = `12px ${getComputedStyle(pen.canvas).fontFamily}`
  pen.textBaseline = "middle"
  for (let time = Math.floor(left / scale / step) * step; time * scale < left + width && time <= end; time += step) {
    const x = Math.round(time * scale - left)
    pen.fillStyle = inks.line
    pen.fillRect(x, 0, 1, RULER)
    pen.fillStyle = inks.words
    pen.fillText(clock(time, step < 1), x + 6, RULER / 2 + 1)
  }
}
