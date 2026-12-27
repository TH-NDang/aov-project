import { resizedImageUrl } from "@aov/ui/lib/sized-image"
import type { MapTeam } from "../../../lib/team-influence.ts"

/**
 * A team's mark drawn for the map: its logo cut out like a sticker, with a thin pale edge that keeps it readable on any
 * ground and in both themes, at a few sizes; and the colour of the logo for its land. The pictures come from another
 * address without leave to read their pixels, so both are made by drawing alone.
 */
export type LogoArt = {
  /** The sticker at several sizes, the largest first. */
  sizes: HTMLCanvasElement[]
  /** Its width over its height. */
  ratio: number
  /** One dot of the logo's colour as strong as the land needs it, for each theme. */
  tint: Record<"light" | "dark", CanvasPattern | string>
}

const LARGEST = 256
const EDGE = 7
const SMALLEST = 16

/** How light the land is in each theme, and how much of the logo's colour it keeps. */
const GROUND = {
  light: { colour: "hsl(0 62% 50%)", light: "hsl(0 0% 79%)", grey: "#cfd1d6" },
  dark: { colour: "hsl(0 40% 50%)", light: "hsl(0 0% 26%)", grey: "#42434a" },
}

function sheet(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext("2d")!
  context.imageSmoothingQuality = "high"
  return [canvas, context]
}

/** Half as large each time, which keeps thin lines that one large step would lose. */
function halves(from: HTMLCanvasElement, smallest = SMALLEST): HTMLCanvasElement[] {
  const sizes = [from]
  for (let last = from; Math.max(last.width, last.height) > smallest; last = sizes.at(-1)!) {
    const [half, context] = sheet(last.width / 2, last.height / 2)
    context.drawImage(last, 0, 0, half.width, half.height)
    sizes.push(half)
  }
  return sizes
}

/** The mark in one flat colour, for its edge. */
function silhouette(mark: HTMLCanvasElement, colour: string) {
  const [canvas, context] = sheet(mark.width, mark.height)
  context.drawImage(mark, 0, 0)
  context.globalCompositeOperation = "source-in"
  context.fillStyle = colour
  context.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}

/** Cuts the mark out with an edge around it and a soft shadow under it. */
function sticker(mark: HTMLCanvasElement, edge: string) {
  const [canvas, context] = sheet(mark.width + EDGE * 4, mark.height + EDGE * 4)
  const [around, aroundContext] = sheet(canvas.width, canvas.height)
  const flat = silhouette(mark, edge)
  for (let turn = 0; turn < 24; turn += 1) {
    const angle = (turn / 24) * Math.PI * 2
    aroundContext.drawImage(flat, EDGE * 2 + Math.cos(angle) * EDGE, EDGE * 2 + Math.sin(angle) * EDGE)
  }
  context.shadowColor = "rgb(0 0 0 / 34%)"
  context.shadowBlur = EDGE
  context.shadowOffsetY = 2
  context.drawImage(around, 0, 0)
  context.shadowColor = "transparent"
  context.drawImage(mark, EDGE * 2, EDGE * 2)
  return canvas
}

/** The colour of a mark as a ground: its mean hue, as vivid and as light as the grounds of the other teams. */
function tintOf(mark: HTMLCanvasElement, { colour, light, grey }: (typeof GROUND)["light"]) {
  const [canvas, context] = sheet(2, 2)
  const dot = halves(mark, 1).at(-1)!
  // Laid over itself, a mark with clear parts comes out opaque in its own colour.
  for (let turn = 0; turn < 24; turn += 1) context.drawImage(dot, 0, 0, 2, 2)
  for (const [mode, fill] of [
    ["saturation", colour],
    ["luminosity", light],
  ] as const) {
    context.globalCompositeOperation = mode
    context.fillStyle = fill
    context.fillRect(0, 0, 2, 2)
  }
  return context.createPattern(canvas, "repeat") ?? grey
}

/** The short name as a mark, for a team without a logo. */
function letterMark(team: MapTeam) {
  const letters = (team.shortName || team.name).slice(0, 5)
  const [canvas, context] = sheet(LARGEST, LARGEST / 2)
  const font = getComputedStyle(document.body).fontFamily
  context.font = `700 ${LARGEST / 2.6}px ${font}`
  const width = Math.min(LARGEST - EDGE * 2, context.measureText(letters).width)
  canvas.width = Math.ceil(width + EDGE)
  context.font = `700 ${LARGEST / 2.6}px ${font}`
  context.fillStyle = "#3a3c44"
  context.textAlign = "center"
  context.textBaseline = "middle"
  context.fillText(letters, canvas.width / 2, canvas.height / 2, width)
  return canvas
}

const load = (url: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image()
    image.decoding = "async"
    image.onload = () => resolve(image.naturalWidth ? image : null)
    image.onerror = () => resolve(null)
    image.src = url
  })

/** The logo at the size the map needs, or as it was stored where no such copy can be had. */
async function loadLogo(url: string) {
  const sized = resizedImageUrl(url, LARGEST)
  return (await load(sized)) ?? (sized === url ? null : load(url))
}

async function draw(team: MapTeam): Promise<LogoArt> {
  // The version made for light grounds stands on the pale edge; one that exists for dark grounds only gets a dark edge.
  const url = team.logoUrl || team.logoDarkUrl
  const image = url ? await loadLogo(url) : null
  if (!image) {
    await document.fonts.ready
    const cut = sticker(letterMark(team), "#fff")
    return {
      sizes: halves(cut),
      ratio: cut.width / cut.height,
      tint: { light: GROUND.light.grey, dark: GROUND.dark.grey },
    }
  }
  const scale = LARGEST / Math.max(image.naturalWidth, image.naturalHeight)
  const [mark, context] = sheet(image.naturalWidth * scale, image.naturalHeight * scale)
  context.drawImage(image, 0, 0, mark.width, mark.height)
  const cut = sticker(mark, team.logoUrl ? "#fff" : "#17181c")
  return {
    sizes: halves(cut),
    ratio: cut.width / cut.height,
    tint: { light: tintOf(mark, GROUND.light), dark: tintOf(mark, GROUND.dark) },
  }
}

const drawn = new Map<string, Promise<LogoArt>>()

/** The mark of a team, drawn once however often it is asked for. */
export function logoArt(team: MapTeam): Promise<LogoArt> {
  const key = `${team.id} ${team.logoUrl} ${team.logoDarkUrl}`
  const known = drawn.get(key)
  if (known) return known
  const art = draw(team)
  drawn.set(key, art)
  return art
}

/** The smallest drawing of a mark that is still as large as it is shown. */
export const artFor = ({ sizes }: LogoArt, pixels: number) =>
  sizes.filter((size) => Math.max(size.width, size.height) >= pixels).at(-1) ?? sizes[0]!
