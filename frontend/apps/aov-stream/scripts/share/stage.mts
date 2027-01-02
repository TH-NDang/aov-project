/**
 * What Stream's drawn cards have in common (ADR-104): the page they stand on, the owl and the name of the top bar,
 * the line at their foot, and the faces and logos of a game. They are drawn with the Wiki's canvas helpers, by the one
 * service that draws both apps' cards.
 */
import { fileURLToPath } from "node:url"
import { createCanvas, type Canvas, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import type { Side } from "@aov/community-contracts"
import {
  drawWordmark,
  STREAM_BLUE,
  STREAM_INK,
  STREAM_NIGHT,
  STREAM_PAPER,
  STREAM_RED,
  STREAM_SOFT,
  wordmarkWidth,
} from "../../../aov-wiki/scripts/share/brand.mts"
import { drawable, fitText, font, JPEG_QUALITY, tile } from "../../../aov-wiki/scripts/share/canvas.mts"
import { readLogo } from "../../../aov-wiki/scripts/share/draw-site.mts"
import type { PictureReader } from "../../../aov-wiki/scripts/share/pictures.mts"
import { nameInitials } from "../../src/lib/tournament-model.ts"
import type { WatchSide } from "../../src/lib/watch-types.ts"

/** The 1.91:1 every app shows as a large card. */
export const [WIDTH, HEIGHT] = [1200, 630]
/** The upright picture that is saved for a feed or a story. */
export const TALL_STAGE = { width: 1080, height: 1350 }
/** The room left free around what a card tells. */
export const EDGE = 52
export const sideColor = (side: Side | null) =>
  side === "BLUE" ? STREAM_BLUE : side === "RED" ? STREAM_RED : STREAM_SOFT

/** The foot of a card, as a baseline. */
const FOOT = HEIGHT - 40
const BRAND = { size: 31, owl: 44, gap: 14 }

/** What a card is drawn with: its pictures, the owl of the top bar, and the language of its words. */
export type CardTools = { picture: PictureReader; owl: Image | null; locale: string }

const OWL = fileURLToPath(new URL("../../src/assets/stream-owl.svg", import.meta.url))
let owl: Promise<Image | null> | undefined
/** The owl of the top bar; a card is drawn without it as well. */
export const readOwl = () => (owl ??= readLogo(OWL).catch(() => null))

/** An empty card of Stream's dark page. */
export function openStage({ width, height } = { width: WIDTH, height: HEIGHT }): {
  canvas: Canvas
  context: SKRSContext2D
} {
  const canvas = createCanvas(width, height)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.textBaseline = "alphabetic"
  context.fillStyle = STREAM_NIGHT
  context.fillRect(0, 0, width, height)
  return { canvas, context }
}

export const closeStage = (canvas: Canvas): Promise<Buffer> => canvas.encode("jpeg", JPEG_QUALITY)

export type Write = {
  size: number
  weight?: 600 | 700
  color?: string
  align?: "left" | "center" | "right"
  /** The room the words have; longer ones are written smaller, down to `least`, then cut. */
  width?: number
  least?: number
}

/** Writes one line in the letters the font has, and gives its width. */
export function write(
  context: SKRSContext2D,
  words: string,
  x: number,
  baseline: number,
  { size, weight = 600, color = STREAM_INK, align = "left", width, least = size * 0.6 }: Write,
): number {
  let line = drawable(words)
  context.textAlign = align
  context.fillStyle = color
  if (width == null) context.font = font(weight, size)
  else {
    fitText(context, line, weight, size, width, Math.round(least))
    while (line.length > 1 && context.measureText(line).width > width)
      line = `${line.replace(/…$/, "").slice(0, -1).trimEnd()}…`
  }
  context.fillText(line, x, baseline)
  return context.measureText(line).width
}

const brandWidth = (context: SKRSContext2D, logo: Image | null) =>
  wordmarkWidth(context, BRAND.size, "stream") + (logo ? BRAND.owl + BRAND.gap : 0)

/** The owl and the name of the site, from `start` on. */
function drawOwn(context: SKRSContext2D, logo: Image | null, start: number, baseline: number) {
  if (logo) context.drawImage(logo, start, baseline - BRAND.size * 0.36 - BRAND.owl / 2, BRAND.owl, BRAND.owl)
  drawWordmark(context, start + (logo ? BRAND.owl + BRAND.gap : 0), baseline, BRAND.size, "left", "stream")
}

/** The same in the corner of a card its picture leaves free: at the top, or with its words on `baseline`. */
export const drawBrand = (
  context: SKRSContext2D,
  logo: Image | null,
  at: "left" | "right" = "right",
  baseline = EDGE + BRAND.size * 0.86,
) => drawOwn(context, logo, at === "left" ? EDGE : context.canvas.width - EDGE - brandWidth(context, logo), baseline)

/** Where a game was played, at the left of the foot. */
export const drawWhere = (context: SKRSContext2D, where: string, width: number) =>
  write(context, where, EDGE, FOOT, { size: 28, color: STREAM_SOFT, width, least: 20 })

/** The same with the owl and the name of the site at the right of the foot. */
export function drawFoot(context: SKRSContext2D, where: string, logo: Image | null) {
  const own = brandWidth(context, logo)
  drawOwn(context, logo, WIDTH - EDGE - own, FOOT)
  drawWhere(context, where, WIDTH - EDGE * 2 - own - 32)
}

/** A picture whole inside a square, as a logo is shown. */
export function contain(context: SKRSContext2D, image: Image, x: number, y: number, size: number) {
  const scale = size / Math.max(image.width, image.height)
  const [width, height] = [image.width * scale, image.height * scale]
  context.drawImage(image, x + (size - width) / 2, y + (size - height) / 2, width, height)
}

type Named = Pick<WatchSide, "name" | "shortName">

/** How much of a logo's paper is left free around it. */
const PAPER_EDGE = 0.08

/**
 * A team's logo. One with a single version brings along the light ground it was drawn for, as everywhere on Stream's
 * dark page (ThemedLogo). Its letters stand in for a logo it does not have.
 */
export function drawTeamLogo(
  context: SKRSContext2D,
  image: Image | null,
  team: Named & Pick<WatchSide, "logoDarkUrl">,
  x: number,
  y: number,
  size: number,
) {
  if (image) {
    if (team.logoDarkUrl) return contain(context, image, x, y, size)
    context.beginPath()
    context.roundRect(x, y, size, size, size * 0.2)
    context.fillStyle = STREAM_PAPER
    context.fill()
    const edge = size * PAPER_EDGE
    return contain(context, image, x + edge, y + edge, size - edge * 2)
  }
  tile(context, null, x, y, size, size * 0.2)
  write(context, nameInitials(team.shortName || team.name), x + size / 2, y + size * 0.64, {
    size: size * 0.4,
    weight: 700,
    align: "center",
    color: STREAM_SOFT,
    width: size * 0.86,
  })
}

/** The logo a dark card shows: the one drawn for dark ground, else the team's only one. */
export const darkLogo = (team: { logoDarkUrl?: string | null; logoUrl?: string | null }) =>
  team.logoDarkUrl || team.logoUrl || null

/** Reads a picture where there is an address of one. */
export const readPicture = (picture: PictureReader, url: string | null | undefined) =>
  url ? picture(url) : Promise.resolve(null)
