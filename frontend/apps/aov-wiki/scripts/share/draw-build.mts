/**
 * Draws a shared build (ADR-066, ADR-092): the hero in the skin its maker chose, the build's name, then the parts they
 * chose to show in the order the Build page reads them. The wide picture is the preview of the link; the tall one is
 * saved for a feed or a story. Chat apps show the wide one about 300 pixels wide, so it holds pictures and counts; the
 * names are in the preview's text (`sharedBuildMeta`). What the items cost is left out of both: it is only the sum the
 * page works out for the player buying them, not a part of the build.
 */
import { createCanvas, type Image, type SKRSContext2D } from "@napi-rs/canvas"
import { BUILD_ITEM_SLOTS } from "@aov/ui/lib/build-items"
import { localeText } from "@aov/ui/lib/locale-text"
import { mainStatReading, mainStats } from "../../src/features/warehouse/build/build-loadout.ts"
import type { LoadoutStat } from "../../src/features/warehouse/build/loadout-stats.ts"
import {
  SHARED_BUILD_CARD,
  TALL_BUILD_CARD,
  type SharedBuild,
  type SharedPicture,
  type SharedPiece,
} from "../../src/features/warehouse/build/shared-build.ts"
import { WHOLE_LOOK } from "../../src/lib/build-look.ts"
import { circle, fitText, font, JPEG_QUALITY, LINE, NIGHT, SOFT, TEXT, tile } from "./canvas.mts"
import { drawBrand, drawLogo, wordmarkWidth } from "./brand.mts"
import { drawGameplayIcon } from "./gameplay-icon.mts"
import type { PictureReader } from "./pictures.mts"

/** The sizes of one shape of the picture. The rows stand one under the other, `width` wide from `left`. */
interface Layout {
  width: number
  height: number
  left: number
  row: number
  name: number
  /** The build's own name, and the skin's under it. */
  words: [number, number]
  item: { size: number; gap: number; corner: number }
  enchantment: { size: number; gap: number }
  arcana: number
  stats: { most: number; size: number; columns: number }
  /** The room between two rows. */
  gap: number
}

const WIDE: Layout = {
  ...SHARED_BUILD_CARD,
  left: 56,
  row: 654,
  name: 76,
  words: [32, 24],
  item: { size: 99, gap: 12, corner: 14 },
  enchantment: { size: 70, gap: 10 },
  arcana: 56,
  stats: { most: 5, size: 30, columns: 0 },
  gap: 26,
}

const TALL: Layout = {
  ...TALL_BUILD_CARD,
  left: 60,
  row: 960,
  name: 112,
  words: [42, 32],
  item: { size: 145, gap: 18, corner: 20 },
  enchantment: { size: 108, gap: 14 },
  arcana: 72,
  stats: { most: 6, size: 34, columns: 2 },
  gap: 32,
}

/** Where the hero stands in the wide picture, beside the rows. */
const WIDE_HERO = { x: 880, from: 440, clear: 860 }
/** The part of the tall picture its artwork fills, and where it starts to go into the page's color. */
const TALL_ART = { height: 940, fadeFrom: 340 }
/** How wide an upright portrait stands at the edge of either: it is a small picture, which the whole width would blur. */
const PORTRAIT_WIDTH = { wide: 440, tall: 660 }
/** Artwork at least this much wider than high is laid out by where the hero stands in it. */
const LANDSCAPE = 1.2
const LOGO = 260
/** The skin's name, which stands on the tall picture's artwork: quieter than the build's, never as dim as the page's. */
const QUIET = "rgb(237 239 242 / 82%)"
/** The clear edge inside an arcana's picture, so that its round stands in line with the rows. */
const ARCANA_EDGE = 0.1

/** A row of the picture, drawn at the height it is given. */
interface Row {
  height: number
  /** Room above it, where it is not the usual one. */
  gap?: number
  draw: (y: number) => void
}

interface Art {
  image: Image
  focal?: SharedPicture["focalPoint"]
}

export interface BuildCardExtras {
  /** What the build's stats read, for a picture that tells them. */
  stats?: readonly LoadoutStat[] | null
  /** The Wiki's logo, beside its name. */
  logo?: Image | null
  tall?: boolean
}

/** Draws the picture as a JPEG. */
export async function drawBuild(
  build: SharedBuild,
  locale: string,
  picture: PictureReader,
  { stats = null, logo = null, tall = false }: BuildCardExtras = {},
): Promise<Buffer> {
  const layout = tall ? TALL : WIDE
  const { parts, name } = build.look ?? WHOLE_LOOK
  const canvas = createCanvas(layout.width, layout.height)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.textBaseline = "alphabetic"
  context.fillStyle = NIGHT
  context.fillRect(0, 0, layout.width, layout.height)

  const load = (url: string | undefined) => (url ? picture(url) : null)
  // A skin whose artwork cannot be had leaves the hero as the hero list shows it.
  const artOf = async (): Promise<Art | null> => {
    const own = await load(build.skin?.art?.url)
    if (own) return { image: own, focal: build.skin?.art?.focalPoint }
    const image = await load(build.hero?.art)
    return image && { image }
  }
  const icons = (shown: boolean, pieces: readonly (SharedPiece | null)[]) =>
    Promise.all(pieces.map((piece) => (shown ? load(piece?.icon) : null)))
  const [art, items, enchantments, arcana, spell] = await Promise.all([
    artOf(),
    icons(true, build.items),
    icons(parts.includes("set"), build.enchantments),
    icons(parts.includes("slots"), build.arcana),
    parts.includes("spell") ? load(build.spell?.icon) : null,
  ])

  if (art) (tall ? drawTallArt : drawWideArt)(context, art)
  else if (!build.hero && logo) {
    const [x, y] = tall ? [(layout.width - LOGO) / 2, 170] : [WIDE_HERO.x - LOGO / 2, (layout.height - LOGO) / 2]
    drawLogo(context, logo, x, y, LOGO)
  }

  const rows: Row[] = [
    ...headRows(context, build, name, locale, layout),
    itemRow(context, items, layout),
    ...setRow(context, build, enchantments, spell, layout),
    ...arcanaRow(context, build, arcana, layout),
    ...(parts.includes("stats") && stats ? statRows(context, mainStats(stats, layout.stats.most), locale, layout) : []),
  ]
  const gapOf = (row: Row, at: number) => (at ? (row.gap ?? layout.gap) : 0)
  const whole = rows.reduce((sum, row, at) => sum + gapOf(row, at) + row.height, 0)
  // The wide picture's rows stand in its middle; the tall one's at its foot, under the hero.
  let y = tall ? layout.height - layout.left - whole : Math.round((layout.height - whole) / 2)
  rows.forEach((row, at) => {
    y += gapOf(row, at)
    row.draw(y)
    y += row.height
  })
  drawSign(context, logo, layout, tall)
  return canvas.encode("jpeg", JPEG_QUALITY)
}

/** Lets what is under it go into the page's color along the line, evenly to the eye. */
function fade(context: SKRSContext2D, from: [number, number], to: [number, number], width: number, height: number) {
  const gradient = context.createLinearGradient(...from, ...to)
  for (let at = 0; at <= 8; at++) {
    const share = at / 8
    gradient.addColorStop(share, `rgb(18 20 25 / ${Math.round((1 - share * share * (3 - 2 * share)) * 100)}%)`)
  }
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
}

/** Fills a frame with a picture, the hero in it as near to `heroX` as the picture reaches. */
function fill(
  context: SKRSContext2D,
  { image, focal }: Art,
  frame: { x: number; width: number; height: number },
  heroX: number,
) {
  const scale = Math.max(frame.width / image.width, frame.height / image.height)
  const [width, height] = [image.width * scale, image.height * scale]
  const between = (least: number, value: number, most: number) => Math.min(most, Math.max(least, value))
  const x = between(frame.x + frame.width - width, heroX - width * (focal?.x ?? 0.5), frame.x)
  const y = between(frame.height - height, frame.height / 2 - height * (focal?.y ?? 0), 0)
  context.save()
  context.beginPath()
  context.rect(frame.x, 0, frame.width, frame.height)
  context.clip()
  context.drawImage(image, x, y, width, height)
  context.restore()
}

const isLandscape = ({ image }: Art) => image.width / image.height >= LANDSCAPE

/** An upright portrait at the right edge, which goes into the page's color on its left. */
function drawPortrait(context: SKRSContext2D, art: Art, width: number, height: number, own: number) {
  const x = width - own
  fill(context, art, { x, width: own, height }, x)
  fade(context, [x, 0], [x + own / 2, 0], width, height)
}

function drawWideArt(context: SKRSContext2D, art: Art) {
  const { width, height } = WIDE
  if (!isLandscape(art)) return drawPortrait(context, art, width, height, PORTRAIT_WIDTH.wide)
  const x = WIDE_HERO.from
  fill(context, art, { x, width: width - x, height }, WIDE_HERO.x)
  fade(context, [x, 0], [WIDE_HERO.clear, 0], width, height)
}

function drawTallArt(context: SKRSContext2D, art: Art) {
  const { width } = TALL
  const { height, fadeFrom } = TALL_ART
  if (isLandscape(art)) fill(context, art, { x: 0, width, height }, width / 2)
  else drawPortrait(context, art, width, height, PORTRAIT_WIDTH.tall)
  fade(context, [0, height], [0, fadeFrom], width, height)
}

/** The letters the font has; a name keeps the others on the page, where every script is at hand. */
const drawable = (words: string) =>
  words
    .replace(/[^\p{Script=Latin}\p{M}0-9 !-/:-@[-`{-~–—…“”‘’×•€]/gu, "")
    .replace(/\s+/g, " ")
    .trim()

/** Words that may stand on the artwork's edge get the page's color around them. */
function overArt(context: SKRSContext2D, size: number) {
  context.shadowColor = NIGHT
  context.shadowBlur = size / 3
}

/** The hero's name, then the build's own and the skin's where it has them. */
function headRows(context: SKRSContext2D, build: SharedBuild, name: string | null, locale: string, layout: Layout) {
  const text = localeText(locale)
  const line = (words: string, weight: 600 | 700, size: number, color: string, gap?: number): Row => ({
    // The words' own height without the room a font keeps under them.
    height: Math.round(size * 0.8),
    gap,
    draw: (y) => {
      context.save()
      overArt(context, size)
      context.textAlign = "left"
      context.fillStyle = color
      fitText(context, words, weight, size, layout.row - 40)
      context.fillText(words, layout.left - (weight === 700 ? size * 0.04 : 0), y + size * 0.76)
      context.restore()
    },
  })
  const own = name && drawable(name)
  const skin = build.skin && drawable(build.skin.name)
  const [nameSize, skinSize] = layout.words
  return [
    line(build.hero?.name ?? text("Build", "Build"), 700, layout.name, TEXT),
    ...(own ? [line(own, 600, nameSize, TEXT, Math.round(nameSize * 0.55))] : []),
    ...(skin ? [line(skin, 600, skinSize, QUIET, Math.round(nameSize * 0.45))] : []),
  ]
}

function itemRow(context: SKRSContext2D, images: readonly (Image | null)[], { left, item, gap }: Layout): Row {
  return {
    height: item.size,
    gap: Math.round(gap * 1.25),
    draw: (y) => {
      for (let at = 0; at < BUILD_ITEM_SLOTS; at++)
        tile(context, images[at] ?? null, left + at * (item.size + item.gap), y, item.size, item.corner)
    },
  }
}

/** A thin dashed line between what is related, as on the page. */
function rule(context: SKRSContext2D, from: [number, number], to: [number, number]) {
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

/** Three enchantments of the primary branch, two of the secondary one, then the talent behind a dashed line. */
function setRow(
  context: SKRSContext2D,
  build: SharedBuild,
  enchantments: readonly (Image | null)[],
  spell: Image | null,
  { left, enchantment: { size, gap } }: Layout,
): Row[] {
  const { parts } = build.look ?? WHOLE_LOOK
  const hasSet = parts.includes("set") && build.enchantments.some(Boolean)
  const hasSpell = parts.includes("spell") && !!build.spell
  if (!hasSet && !hasSpell) return []
  const wide = gap * 3
  return [
    {
      height: size,
      draw: (y) => {
        let x = left
        if (hasSet)
          enchantments.forEach((image, at) => {
            if (at) x += at === 3 ? wide : gap
            circle(context, image, x, y, size)
            x += size
          })
        if (!hasSpell) return
        if (hasSet) {
          rule(context, [x + wide, y + 2], [x + wide, y + size - 2])
          x += wide * 2
        }
        circle(context, spell, x, y, size)
      },
    },
  ]
}

/** Each kind of arcana with how many of it are placed; more than six kinds go on over smaller lines. */
function arcanaRow(
  context: SKRSContext2D,
  build: SharedBuild,
  images: readonly (Image | null)[],
  { left, row, arcana }: Layout,
): Row[] {
  const { parts } = build.look ?? WHOLE_LOOK
  const kinds = build.arcana.length
  if (!parts.includes("slots") || !kinds) return []
  const lines = Math.min(3, Math.ceil(kinds / 6))
  const columns = Math.ceil(kinds / lines)
  const cell = Math.min(row / columns, arcana * 2.05)
  const size = Math.round(Math.min(arcana * [1, 0.86, 0.7][lines - 1]!, cell * 0.52))
  const step = Math.round(size * 1.16)
  return [
    {
      height: size + step * (lines - 1),
      draw: (top) => {
        context.save()
        overArt(context, size / 2)
        context.textAlign = "left"
        context.fillStyle = TEXT
        context.font = font(700, Math.round(size * 0.46))
        build.arcana.forEach((piece, at) => {
          const x = left + (at % columns) * cell - size * ARCANA_EDGE
          const y = top + Math.floor(at / columns) * step
          const image = images[at]
          if (image) context.drawImage(image, x, y, size, size)
          context.fillText(`×${piece.count}`, x + size + size * 0.12, y + size * 0.66)
        })
        context.restore()
      },
    },
  ]
}

/** The build's main stats: their marks and figures in one line, or with their names in columns under a dashed line. */
function statRows(context: SKRSContext2D, stats: readonly LoadoutStat[], locale: string, layout: Layout): Row[] {
  const { left, row } = layout
  const { size, columns } = layout.stats
  const text = localeText(locale)
  if (!stats.length) return []
  const mark = Math.round(size * 0.86)
  const icon = (stat: LoadoutStat, x: number, y: number) => {
    context.fillStyle = SOFT
    drawGameplayIcon(context, stat.icon, x, y + (size - mark) / 2 + size * 0.02, mark)
  }

  if (columns)
    return [
      { height: 2, draw: (y) => rule(context, [left, y], [left + row, y]) },
      ...Array.from({ length: Math.ceil(stats.length / columns) }, (_, line): Row => ({
        height: size,
        gap: line ? Math.round(size * 0.6) : undefined,
        draw: (y) => {
          const between = 60
          const width = (row - between * (columns - 1)) / columns
          stats.slice(line * columns, (line + 1) * columns).forEach((stat, at) => {
            const x = left + at * (width + between)
            icon(stat, x, y)
            context.textAlign = "right"
            context.fillStyle = TEXT
            context.font = font(700, size)
            const reading = mainStatReading(stat)
            context.fillText(reading, x + width, y + size * 0.84)
            const room = width - mark * 1.5 - context.measureText(reading).width - size / 2
            context.textAlign = "left"
            context.fillStyle = SOFT
            const name = text(stat.vi, stat.en)
            fitText(context, name, 600, Math.round(size * 0.88), room, 20)
            context.fillText(name, x + mark * 1.5, y + size * 0.84)
          })
        },
      })),
    ]

  return [
    {
      height: size,
      draw: (y) => {
        context.save()
        overArt(context, size)
        context.textAlign = "left"
        context.font = font(700, size)
        const beside = Math.round(size * 0.28)
        const widths = stats.map((stat) => mark + beside + context.measureText(mainStatReading(stat)).width)
        const used = widths.reduce((sum, width) => sum + width, 0)
        const gap = Math.min(size, (row - used) / Math.max(1, stats.length - 1))
        let x = left
        stats.forEach((stat, at) => {
          icon(stat, x, y)
          context.fillStyle = TEXT
          context.fillText(mainStatReading(stat), x + mark + beside, y + size * 0.86)
          x += widths[at]! + gap
        })
        context.restore()
      },
    },
  ]
}

/** Whose picture it is, on a plate that keeps the name readable over any artwork: at the foot, or over the tall one. */
function drawSign(context: SKRSContext2D, logo: Image | null, layout: Layout, tall: boolean) {
  const size = tall ? 32 : 24
  const [height, inset, edge] = [size * 2.1, size * 0.6, tall ? 44 : 32]
  const mark = logo ? Math.round((size * 32) / 19) + Math.round(size / 2) : 0
  const width = wordmarkWidth(context, size) + mark + inset * (logo ? 1.6 : 2.4)
  const x = layout.width - edge - width
  const y = tall ? edge : layout.height - edge - height
  context.beginPath()
  context.roundRect(x, y, width, height, height / 2)
  context.fillStyle = "rgb(18 20 25 / 78%)"
  context.fill()
  drawBrand(context, logo, x + inset * (logo ? 0.6 : 1.2), y + height / 2 + size * 0.36, size)
}
