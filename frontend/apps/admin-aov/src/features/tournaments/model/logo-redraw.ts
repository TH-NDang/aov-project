/**
 * Redraws a team logo for its plate (ADR-050): the coloured parts become one ink and the light parts drawn on them,
 * such as the letters inside the blocks of a logo, are left open, so the logo still reads when drawn in one colour.
 * The outline follows the logo's own pixels: the ink is enlarged smoothly, its edge found where it crosses half, and
 * that edge smoothed between its corners so a small logo does not come out jagged.
 */

export type LogoPixels = { width: number; height: number; data: ArrayLike<number> }

export type RedrawOptions = {
  /**
   * Which parts become the ink. `COLOUR`: the coloured and dark parts, with light greyish parts drawn on them (letters
   * in the blocks) left open. `LIGHT`: the light parts, with dark and coloured parts left open, inside a line around the
   * whole logo; for a dark mascot, which then reads as a light one drawn with lines of the plate.
   */
  ink?: RedrawInk
  /**
   * How light a part must be to count as light, 0 to 1. `COLOUR` measures greyish parts by their darkest channel, and 1
   * keeps every part as ink; `LIGHT` measures every part by its brightness, colours included.
   */
  white?: number
  /** With `LIGHT`: the width of the line around the logo, as a share of its long side. */
  outline?: number
  /** How far apart, in logo pixels, the outline is smoothed; more rounds off small wobbles, too much softens corners. */
  smoothing?: number
}

export type RedrawInk = "COLOUR" | "LIGHT"

export type Redraw = { width: number; height: number; d: string }

type Point = [number, number]

/** The edge is found on a grid this many times finer than the logo, at most `FINE` points a side in all. */
const MAX_SCALE = 8
const FINE = 1600
const STEP = 0.25
const CORNER_DEGREES = 55

export type RedrawSource = { url: string; dark: boolean }

/**
 * The versions of a logo a redraw can start from, the one a plate of this ink shows first. White parts are left open
 * by default only in the version for a light ground, where white is the letters knocked out of the blocks; the version
 * for a dark ground draws its letters in white, so there they are ink.
 */
export function redrawSources(logoUrl: string, logoDarkUrl: string, ink: "white" | "black"): RedrawSource[] {
  const light = logoUrl ? [{ url: logoUrl, dark: false }] : []
  const dark = logoDarkUrl && logoDarkUrl !== logoUrl ? [{ url: logoDarkUrl, dark: true }] : []
  return ink === "white" ? [...dark, ...light] : [...light, ...dark]
}

/** How much of each pixel is ink, for the parts {@link RedrawOptions.ink} chooses. */
export function inkCoverage(
  { width, height, data }: LogoPixels,
  { ink = "COLOUR", white = ink === "LIGHT" ? 0.08 : 0.72, outline = 0 }: Omit<RedrawOptions, "smoothing"> = {},
): Float32Array {
  const coverage = new Float32Array(width * height)
  const alpha = new Float32Array(width * height)
  for (let index = 0; index < width * height; index++) {
    const r = data[index * 4] / 255
    const g = data[index * 4 + 1] / 255
    const b = data[index * 4 + 2] / 255
    alpha[index] = data[index * 4 + 3] / 255
    if (ink === "LIGHT") {
      coverage[index] = alpha[index] * clamp((0.299 * r + 0.587 * g + 0.114 * b - white) / 0.08 + 0.5)
      continue
    }
    const low = Math.min(r, g, b)
    const saturation = Math.max(r, g, b) - low
    const light = white >= 1 ? 0 : clamp((low - white) / 0.1) * clamp(1 - (saturation - 0.12) / 0.2)
    coverage[index] = alpha[index] * (1 - light)
  }
  if (ink === "LIGHT" && outline > 0) {
    const inner = erode(alpha, width, height, outline * Math.max(width, height))
    for (let index = 0; index < coverage.length; index++)
      coverage[index] = Math.max(coverage[index], alpha[index] - inner[index])
  }
  return coverage
}

/** The field shrunk by `radius` pixels: each pixel takes the least value within that distance. */
function erode(field: Float32Array, width: number, height: number, radius: number) {
  const reach = Math.ceil(radius)
  const offsets: Point[] = []
  for (let dy = -reach; dy <= reach; dy++)
    for (let dx = -reach; dx <= reach; dx++) if (dx * dx + dy * dy <= radius * radius) offsets.push([dx, dy])
  const out = new Float32Array(field.length)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let least = 1
      for (const [dx, dy] of offsets) {
        const sx = x + dx
        const sy = y + dy
        const value = sx < 0 || sy < 0 || sx >= width || sy >= height ? 0 : field[sy * width + sx]
        if (value < least) {
          least = value
          if (least === 0) break
        }
      }
      out[y * width + x] = least
    }
  return out
}

/** The outline of a logo's ink as SVG path data in the logo's own pixels, to fill with the even-odd rule. */
export function redrawLogo(pixels: LogoPixels, { smoothing = 0.9, ...parts }: RedrawOptions = {}): Redraw {
  const { width, height } = pixels
  const scale = Math.max(2, Math.min(MAX_SCALE, Math.round(FINE / Math.max(width, height))))
  const field = enlarge(inkCoverage(pixels, parts), width, height, scale)
  const lines = isoLines(field.data, field.width, field.height, 0.5)
    .map((line) => line.map(([x, y]): Point => [(x - scale) / scale, (y - scale) / scale]))
    .filter((line) => Math.abs(area(line)) >= 0.5)
  const d = lines.map((line) => pathOf(smoothLine(line, smoothing))).join("")
  return { width, height, d }
}

/** A complete SVG of a redraw, in `color`, scaled to `width` pixels wide. */
export function redrawSvg({ width, height, d }: Redraw, size = width, color = "#fff") {
  const scaled = Math.round((size * height) / width)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${size}" height="${scaled}">` +
    `<path fill="${color}" fill-rule="evenodd" d="${d}"/></svg>`
  )
}

function clamp(value: number) {
  return value < 0 ? 0 : value > 1 ? 1 : value
}

/**
 * Enlarges a field by a whole factor with Catmull-Rom (bicubic) interpolation, with one logo pixel of empty margin on
 * every side so every edge closes.
 */
function enlarge(field: Float32Array, width: number, height: number, scale: number) {
  const outWidth = (width + 2) * scale
  const outHeight = (height + 2) * scale
  const out = new Float32Array(outWidth * outHeight)
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : field[y * width + x])
  const weights = (t: number) => {
    const t2 = t * t
    const t3 = t2 * t
    return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2]
  }
  for (let oy = 0; oy < outHeight; oy++) {
    const sy = (oy + 0.5) / scale - 1 - 0.5
    const y0 = Math.floor(sy)
    const wy = weights(sy - y0)
    for (let ox = 0; ox < outWidth; ox++) {
      const sx = (ox + 0.5) / scale - 1 - 0.5
      const x0 = Math.floor(sx)
      const wx = weights(sx - x0)
      let sum = 0
      for (let j = 0; j < 4; j++) {
        let row = 0
        for (let i = 0; i < 4; i++) row += wx[i] * at(x0 - 1 + i, y0 - 1 + j)
        sum += wy[j] * row
      }
      out[oy * outWidth + ox] = sum
    }
  }
  return { data: out, width: outWidth, height: outHeight }
}

/** Closed lines where a field crosses `level`, by marching squares; a point sits at the centre of its sample. */
function isoLines(field: Float32Array, width: number, height: number, level: number): Point[][] {
  const value = (x: number, y: number) => field[y * width + x] - level
  const crossing = (ax: number, ay: number, bx: number, by: number): Point => {
    const a = value(ax, ay)
    const b = value(bx, by)
    const t = a === b ? 0.5 : a / (a - b)
    return [ax + (bx - ax) * t + 0.5, ay + (by - ay) * t + 0.5]
  }
  // Each edge of a cell is keyed so the segments of neighbouring cells meet at the same key.
  const key = (x: number, y: number, side: "h" | "v") => `${side}${x},${y}`
  const next = new Map<string, string>()
  const points = new Map<string, Point>()
  const link = (from: [number, number, "h" | "v"], to: [number, number, "h" | "v"]) => {
    const a = key(...from)
    const b = key(...to)
    for (const [k, [x, y, side]] of [
      [a, from],
      [b, to],
    ] as const) {
      if (!points.has(k)) points.set(k, side === "h" ? crossing(x, y, x + 1, y) : crossing(x, y, x, y + 1))
    }
    next.set(a, b)
  }
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const tl = value(x, y) > 0 ? 1 : 0
      const tr = value(x + 1, y) > 0 ? 1 : 0
      const br = value(x + 1, y + 1) > 0 ? 1 : 0
      const bl = value(x, y + 1) > 0 ? 1 : 0
      const cell = (tl << 3) | (tr << 2) | (br << 1) | bl
      const top: [number, number, "h"] = [x, y, "h"]
      const bottom: [number, number, "h"] = [x, y + 1, "h"]
      const left: [number, number, "v"] = [x, y, "v"]
      const right: [number, number, "v"] = [x + 1, y, "v"]
      // Segments run with the ink on their left, so outer lines and holes turn opposite ways.
      switch (cell) {
        case 1:
          link(bottom, left)
          break
        case 2:
          link(right, bottom)
          break
        case 3:
          link(right, left)
          break
        case 4:
          link(top, right)
          break
        case 5:
          if (value(x, y) + value(x + 1, y) + value(x + 1, y + 1) + value(x, y + 1) > 0) {
            link(top, left)
            link(bottom, right)
          } else {
            link(top, right)
            link(bottom, left)
          }
          break
        case 6:
          link(top, bottom)
          break
        case 7:
          link(top, left)
          break
        case 8:
          link(left, top)
          break
        case 9:
          link(bottom, top)
          break
        case 10:
          if (value(x, y) + value(x + 1, y) + value(x + 1, y + 1) + value(x, y + 1) > 0) {
            link(left, bottom)
            link(right, top)
          } else {
            link(left, top)
            link(right, bottom)
          }
          break
        case 11:
          link(right, top)
          break
        case 12:
          link(left, right)
          break
        case 13:
          link(bottom, right)
          break
        case 14:
          link(left, bottom)
          break
      }
    }
  }
  const lines: Point[][] = []
  const seen = new Set<string>()
  for (const start of next.keys()) {
    if (seen.has(start)) continue
    const line: Point[] = []
    let at: string | undefined = start
    while (at && !seen.has(at)) {
      seen.add(at)
      line.push(points.get(at)!)
      at = next.get(at)
    }
    if (line.length >= 3) lines.push(line)
  }
  return lines
}

function area(line: Point[]) {
  let sum = 0
  for (let i = 0; i < line.length; i++) {
    const [x1, y1] = line[i]
    const [x2, y2] = line[(i + 1) % line.length]
    sum += x1 * y2 - x2 * y1
  }
  return sum / 2
}

/** The same closed line with points every `STEP` logo pixels. */
function evenly(line: Point[]): Point[] {
  const out: Point[] = []
  let carried = 0
  for (let i = 0; i < line.length; i++) {
    const [x1, y1] = line[i]
    const [x2, y2] = line[(i + 1) % line.length]
    const length = Math.hypot(x2 - x1, y2 - y1)
    let along = carried
    while (along < length) {
      const t = along / length
      out.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t])
      along += STEP
    }
    carried = along - length
  }
  return out.length >= 3 ? out : line
}

/** Where the line turns sharply over about a logo pixel each way: the corners kept sharp. */
function corners(line: Point[]): boolean[] {
  const n = line.length
  const reach = Math.max(2, Math.round(1.1 / STEP))
  const turn = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const [ax, ay] = line[(i - reach + n) % n]
    const [bx, by] = line[i]
    const [cx, cy] = line[(i + reach) % n]
    const a = Math.atan2(by - ay, bx - ax)
    const c = Math.atan2(cy - by, cx - bx)
    let delta = Math.abs(c - a)
    if (delta > Math.PI) delta = 2 * Math.PI - delta
    turn[i] = (delta * 180) / Math.PI
  }
  const corner = new Array<boolean>(n).fill(false)
  for (let i = 0; i < n; i++) {
    if (turn[i] < CORNER_DEGREES) continue
    let peak = true
    for (let k = 1; k <= reach && peak; k++) {
      if (turn[(i + k) % n] > turn[i] || turn[(i - k + n) % n] >= turn[i]) peak = false
    }
    corner[i] = peak
  }
  return corner
}

/** Gaussian-smooths a closed line along its length, never across a corner; corners stay where they are. */
function smoothLine(raw: Point[], smoothing: number): { points: Point[]; corner: boolean[] } {
  const line = evenly(raw)
  const n = line.length
  const corner = corners(line)
  const sigma = smoothing / STEP
  const reach = Math.ceil(sigma * 2.5)
  const kernel = Array.from({ length: reach * 2 + 1 }, (_, k) => Math.exp(-((k - reach) ** 2) / (2 * sigma * sigma)))
  const out: Point[] = line.map(([x, y], i) => {
    if (corner[i] || sigma <= 0) return [x, y]
    let sx = 0
    let sy = 0
    let sw = 0
    for (const direction of [-1, 1]) {
      for (let k = direction === -1 ? 1 : 0; k <= reach; k++) {
        const j = (i + direction * k + n * 4) % n
        if (k > 0 && corner[j]) break
        const w = kernel[reach + k]
        sx += line[j][0] * w
        sy += line[j][1] * w
        sw += w
      }
    }
    return [sx / sw, sy / sw]
  })
  return simplify(out, corner)
}

/** Drops points that sit within a hair of the line through their neighbours, keeping every corner. */
function simplify(points: Point[], corner: boolean[]) {
  const keep: Point[] = []
  const keptCorner: boolean[] = []
  const tolerance = 0.03
  let last = points[points.length - 1]
  for (let i = 0; i < points.length; i++) {
    const next = points[(i + 1) % points.length]
    const [x, y] = points[i]
    const dx = next[0] - last[0]
    const dy = next[1] - last[1]
    const length = Math.hypot(dx, dy) || 1
    const off = Math.abs((x - last[0]) * dy - (y - last[1]) * dx) / length
    if (corner[i] || off > tolerance || i % 6 === 0) {
      keep.push(points[i])
      keptCorner.push(corner[i])
      last = points[i]
    }
  }
  return { points: keep, corner: keptCorner }
}

/** A closed line as cubic curves through its points (Catmull-Rom), sharp at its corners. */
function pathOf({ points, corner }: { points: Point[]; corner: boolean[] }) {
  const n = points.length
  const f = (value: number) => (Math.round(value * 100) / 100).toString()
  const tangent = (i: number): Point => {
    if (corner[i]) return [0, 0]
    const [ax, ay] = points[(i - 1 + n) % n]
    const [bx, by] = points[(i + 1) % n]
    return [(bx - ax) / 2, (by - ay) / 2]
  }
  let d = `M${f(points[0][0])} ${f(points[0][1])}`
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const [x1, y1] = points[i]
    const [x2, y2] = points[j]
    if (corner[i] && corner[j]) {
      d += `L${f(x2)} ${f(y2)}`
      continue
    }
    const [t1x, t1y] = tangent(i)
    const [t2x, t2y] = tangent(j)
    d += `C${f(x1 + t1x / 3)} ${f(y1 + t1y / 3)} ${f(x2 - t2x / 3)} ${f(y2 - t2y / 3)} ${f(x2)} ${f(y2)}`
  }
  return d + "Z"
}
