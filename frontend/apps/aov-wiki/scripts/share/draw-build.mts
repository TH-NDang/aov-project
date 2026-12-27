/**
 * Draws a shared build (ADR-066, ADR-092): the hero in the skin its maker chose, the build's name and note, then the
 * parts they chose to show in the order the Build page reads them. Who the hero is stands small on a plate at the
 * artwork's corner: the preview's title says it as well, and the build is what the picture is for. The wide picture is
 * the preview of the link; the tall one is saved for a feed or a story. Chat apps show the wide one about 300 pixels
 * wide, so it holds pictures and counts, and the names are in the preview's text (`sharedBuildMeta`); the tall one names
 * the items. What the items cost is left out of both: it is only the sum the page works out for the player buying them,
 * not a part of the build.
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
import { versionDay, WHOLE_LOOK } from "../../src/lib/build-look.ts"
import { circle, fitText, font, JPEG_QUALITY, LINE, NIGHT, SOFT, TEXT, tile, wrapText } from "./canvas.mts"
import { drawBrand, drawLogo, wordmarkWidth } from "./brand.mts"
import { facePlace } from "./face-place.mts"
import { drawGameplayIcon } from "./gameplay-icon.mts"
import type { PictureReader } from "./pictures.mts"

/** The sizes of one shape of the picture. The rows stand one under the other, `width` wide from `left`. */
interface Layout {
  width: number
  height: number
  left: number
  row: number
  /** The build's own name, and its note under it. */
  words: { name: number; note: number }
  /** The items side by side, or `columns` of them with their names. */
  item: { size: number; gap: number; corner: number; named?: { columns: number; size: number } }
  /** The enchantments, the one of the last tier larger, as on the page. */
  enchantment: { size: number; last: number; gap: number }
  arcana: number
  stats: { most: number; size: number; columns: number }
  /** The room between two rows. */
  gap: number
}

const WIDE: Layout = {
  ...SHARED_BUILD_CARD,
  left: 52,
  row: 702,
  words: { name: 46, note: 25 },
  item: { size: 107, gap: 12, corner: 15 },
  enchantment: { size: 72, last: 94, gap: 10 },
  arcana: 58,
  stats: { most: 5, size: 32, columns: 0 },
  gap: 30,
}

const TALL: Layout = {
  ...TALL_BUILD_CARD,
  left: 60,
  row: 960,
  words: { name: 60, note: 32 },
  item: { size: 104, gap: 22, corner: 16, named: { columns: 3, size: 28 } },
  enchantment: { size: 108, last: 136, gap: 14 },
  arcana: 66,
  stats: { most: 6, size: 34, columns: 2 },
  gap: 32,
}

/** Where the hero's face is in the wide picture, beside the rows, and how far right the artwork may begin for it. */
const WIDE_HERO = { x: 880, from: 440, latest: 600 }
/** Where the wide picture's artwork comes out of the page's color, and where it is clear. */
const WIDE_FADE = [520, 930] as const
/** The part of the tall picture its artwork fills, where it starts to go into the page's color, and where it is gone. */
const TALL_ART = { height: 940, fadeFrom: 250, gone: 800 }
/** How wide an upright portrait stands at the edge of either: it is a small picture, which the whole width would blur. */
const PORTRAIT_WIDTH = { wide: 440, tall: 660 }
/** Artwork at least this much wider than high is laid out by where the hero stands in it. */
const LANDSCAPE = 1.2
const LOGO = 260
/** How far the second line of a note stands under the first, in its size. */
const NOTE_LINE = 1.36
/** The build's note, which stands on the tall picture's artwork: quieter than the name, never as dim as the page's. */
const QUIET = "rgb(237 239 242 / 82%)"
/** The plate of whatever stands on the artwork itself. */
const PLATE = "rgb(18 20 25 / 78%)"
/** The widest a name on the hero's plate gets, so that the plate stays clear of the rows. */
const PLATE_WORDS = { wide: 270, tall: 420 }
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
  /** Asks for the hero's own wide artwork, for a build whose maker chose no skin. */
  heroArt?: () => Promise<SharedPicture | null>
}

/** Draws the picture as a JPEG. */
export async function drawBuild(
  build: SharedBuild,
  locale: string,
  picture: PictureReader,
  { stats = null, logo = null, tall = false, heroArt }: BuildCardExtras = {},
): Promise<Buffer> {
  const layout = tall ? TALL : WIDE
  const { parts, day } = build.look ?? WHOLE_LOOK
  const canvas = createCanvas(layout.width, layout.height)
  const context = canvas.getContext("2d")
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = "high"
  context.textBaseline = "alphabetic"
  context.fillStyle = NIGHT
  context.fillRect(0, 0, layout.width, layout.height)

  const load = (url: string | undefined) => (url ? picture(url) : null)
  /** Wide artwork with the place of the face in it, which the upright portrait of the same look tells. */
  const placed = async (art: SharedPicture | null | undefined, portrait: string | undefined): Promise<Art | null> => {
    const image = await load(art?.url)
    if (!image) return null
    const upright = !art?.focalPoint && isLandscape(image) && (await load(portrait))
    return { image, focal: art?.focalPoint ?? (upright ? facePlace(image, upright) : null) }
  }
  // A skin whose artwork cannot be had leaves the hero in their own, and a hero without any in their portrait.
  const artOf = async () =>
    (await placed(build.skin?.art, build.skin?.portrait)) ??
    (await placed(await heroArt?.(), build.hero?.art)) ??
    (await placed(build.hero?.art ? { url: build.hero.art } : null, undefined))
  const icons = (shown: boolean, pieces: readonly (SharedPiece | null)[]) =>
    Promise.all(pieces.map((piece) => (shown ? load(piece?.icon) : null)))
  const [art, face, items, enchantments, arcana, spell] = await Promise.all([
    artOf(),
    load(build.hero?.head),
    icons(true, build.items),
    icons(parts.includes("set"), build.enchantments),
    icons(parts.includes("slots"), build.arcana),
    parts.includes("spell") ? load(build.spell?.icon) : null,
  ])

  if (art) (tall ? drawTallArt : drawWideArt)(context, art)
  else if (!build.hero && logo) {
    const [x, y] = tall
      ? [(layout.width - LOGO) / 2, 170]
      : [(layout.left + layout.row + layout.width - LOGO) / 2, (layout.height - LOGO) / 2]
    drawLogo(context, logo, x, y, LOGO)
  }

  const rows: Row[] = [
    ...titleRows(context, build, locale, layout),
    ...itemRows(context, build, items, layout),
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
  const madeOn = day && versionDay(day)
  drawSign(context, logo, madeOn && localeText(locale)(`Bản ${madeOn}`, `Version ${madeOn}`), layout, tall)
  drawHero(context, build, face, layout, tall)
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

const between = (least: number, value: number, most: number) => Math.min(most, Math.max(least, value))

/** Fills a frame with a picture, the hero in it as near to `heroX` as the picture reaches. */
function fill(
  context: SKRSContext2D,
  { image, focal }: Art,
  frame: { x: number; width: number; height: number },
  heroX: number,
) {
  const scale = Math.max(frame.width / image.width, frame.height / image.height)
  const [width, height] = [image.width * scale, image.height * scale]
  const x = between(frame.x + frame.width - width, heroX - width * (focal?.x ?? 0.5), frame.x)
  const y = between(frame.height - height, frame.height / 2 - height * (focal?.y ?? 0), 0)
  context.save()
  context.beginPath()
  context.rect(frame.x, 0, frame.width, frame.height)
  context.clip()
  context.drawImage(image, x, y, width, height)
  context.restore()
}

const isLandscape = (image: Image) => image.width / image.height >= LANDSCAPE

/** An upright portrait at the right edge, which goes into the page's color on its left. */
function drawPortrait(context: SKRSContext2D, art: Art, width: number, height: number, own: number) {
  const x = width - own
  fill(context, art, { x, width: own, height }, x)
  fade(context, [x, 0], [x + own / 2, 0], width, height)
}

function drawWideArt(context: SKRSContext2D, art: Art) {
  const { width, height } = WIDE
  if (!isLandscape(art.image)) return drawPortrait(context, art, width, height, PORTRAIT_WIDTH.wide)
  const across = Math.max(width - WIDE_HERO.from, (art.image.width * height) / art.image.height)
  // Artwork with the hero at its left begins further right, or the rows would stand on the face.
  const x = between(WIDE_HERO.from, WIDE_HERO.x - across * (art.focal?.x ?? 0.5), WIDE_HERO.latest)
  fill(context, art, { x, width: width - x, height }, WIDE_HERO.x)
  fade(context, [Math.max(WIDE_FADE[0], x), 0], [WIDE_FADE[1], 0], width, height)
}

function drawTallArt(context: SKRSContext2D, art: Art) {
  const { width } = TALL
  const { height, fadeFrom, gone } = TALL_ART
  if (isLandscape(art.image)) fill(context, art, { x: 0, width, height }, width / 2)
  else drawPortrait(context, art, width, height, PORTRAIT_WIDTH.tall)
  fade(context, [0, gone], [0, fadeFrom], width, height)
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

/** The build's own name and its note, where it has them; a build of no hero and no name is told as what it is. */
function titleRows(context: SKRSContext2D, build: SharedBuild, locale: string, layout: Layout): Row[] {
  const { left, row, words } = layout
  const room = row - 40
  const name = drawable(build.look?.name ?? "") || (build.hero ? "" : localeText(locale)("Build", "Build"))
  const note = drawable(build.look?.note ?? "")
  const rows: Row[] = []
  const write = (lines: readonly string[], size: number, color: string, y: number) => {
    context.save()
    overArt(context, size)
    context.textAlign = "left"
    context.fillStyle = color
    lines.forEach((line, at) => context.fillText(line, left, y + size * (0.76 + at * NOTE_LINE)))
    context.restore()
  }
  if (name)
    rows.push({
      // The words' own height without the room a font keeps under them.
      height: Math.round(words.name * 0.8),
      draw: (y) => {
        fitText(context, name, 700, words.name, room)
        write([name], words.name, TEXT, y)
      },
    })
  if (note) {
    context.font = font(600, words.note)
    const lines = wrapText(context, note, room, 2)
    rows.push({
      height: Math.round(words.note * (0.8 + (lines.length - 1) * NOTE_LINE)),
      gap: Math.round(words.note * 0.8),
      draw: (y) => {
        context.font = font(600, words.note)
        write(lines, words.note, layout.item.named ? QUIET : SOFT, y)
      },
    })
  }
  return rows
}

/** The six items side by side, or in columns with their names beside them. */
function itemRows(context: SKRSContext2D, build: SharedBuild, images: readonly (Image | null)[], layout: Layout) {
  const { left, row, item, gap } = layout
  const slots = Array.from({ length: BUILD_ITEM_SLOTS }, (_, at) => at)
  const columns = item.named?.columns ?? BUILD_ITEM_SLOTS
  const cell = item.named ? row / columns : item.size + item.gap
  const lines = Array.from({ length: Math.ceil(BUILD_ITEM_SLOTS / columns) }, (_, line) =>
    slots.slice(line * columns, (line + 1) * columns),
  )
  return lines.map((line, at): Row => ({
    height: item.size,
    gap: at ? item.gap : Math.round(gap * 1.25),
    draw: (y) =>
      line.forEach((slot, column) => {
        const x = left + column * cell
        tile(context, images[slot] ?? null, x, y, item.size, item.corner)
        const name = item.named && drawable(build.items[slot]?.name ?? "")
        if (name)
          drawBeside(context, name, item.named!.size, x + item.size + 16, y + item.size / 2, cell - item.size - 32)
      }),
  }))
}

/** A name beside its picture, on one or two lines around the picture's middle. */
function drawBeside(context: SKRSContext2D, name: string, size: number, x: number, middle: number, room: number) {
  context.save()
  overArt(context, size)
  context.textAlign = "left"
  context.fillStyle = TEXT
  context.font = font(600, size)
  const lines = wrapText(context, name, room, 2)
  const step = size * 1.28
  lines.forEach((line, at) => context.fillText(line, x, middle + size * 0.36 + (at - (lines.length - 1) / 2) * step))
  context.restore()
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
  { left, enchantment: { size, last, gap } }: Layout,
): Row[] {
  const { parts } = build.look ?? WHOLE_LOOK
  const hasSet = parts.includes("set") && build.enchantments.some(Boolean)
  const hasSpell = parts.includes("spell") && !!build.spell
  if (!hasSet && !hasSpell) return []
  const wide = gap * 3
  const height = hasSet ? last : size
  return [
    {
      height,
      draw: (top) => {
        let x = left
        const put = (image: Image | null, side: number) => {
          circle(context, image, x, top + (height - side) / 2, side)
          x += side
        }
        if (hasSet)
          enchantments.forEach((image, at) => {
            if (at) x += at === 3 ? wide : gap
            put(image, at === 2 ? last : size)
          })
        if (!hasSpell) return
        if (hasSet) {
          const inset = (height - size) / 2 + 2
          rule(context, [x + wide, top + inset], [x + wide, top + height - inset])
          x += wide * 2
        }
        put(spell, size)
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

/** A round-ended plate that keeps what stands on it readable over any artwork. */
function plate(context: SKRSContext2D, x: number, y: number, width: number, height: number) {
  context.beginPath()
  context.roundRect(x, y, width, height, height / 2)
  context.fillStyle = PLATE
  context.fill()
}

/** Whose picture it is, with the version of the game the build was made on, at the top right corner. */
function drawSign(context: SKRSContext2D, logo: Image | null, version: string | null, layout: Layout, tall: boolean) {
  const size = tall ? 30 : 21
  const [height, inset, edge] = [size * 2.1, size * 0.6, tall ? 44 : 32]
  const mark = logo ? Math.round((size * 32) / 19) + Math.round(size / 2) : 0
  const small = font(600, Math.round(size * 0.9))
  context.font = small
  const told = version ? context.measureText(version).width + size * 1.4 : 0
  const own = wordmarkWidth(context, size) + mark + inset * (logo ? 1.6 : 2.4)
  const x = layout.width - edge - own - told
  plate(context, x, edge, own + told, height)
  drawBrand(context, logo, x + inset * (logo ? 0.6 : 1.2), edge + height / 2 + size * 0.36, size)
  if (!version) return
  const at = x + own + size * 0.1
  context.fillStyle = "rgb(164 173 186 / 45%)"
  context.fillRect(at, edge + height * 0.28, 2, height * 0.44)
  context.font = small
  context.textAlign = "left"
  context.fillStyle = SOFT
  context.fillText(version, at + size * 0.6, edge + height / 2 + size * 0.33)
}

/** Who plays the build and in which skin: a small plate at the artwork's foot, or at the head of the tall one. */
function drawHero(
  context: SKRSContext2D,
  { hero, skin }: SharedBuild,
  face: Image | null,
  layout: Layout,
  tall: boolean,
) {
  if (!hero) return
  const [size, inset, edge] = tall ? [92, 12, 44] : [72, 10, 32]
  const [large, small] = tall ? [40, 26] : [32, 21]
  const room = tall ? PLATE_WORDS.tall : PLATE_WORDS.wide
  const name = drawable(hero.name)
  const worn = skin ? drawable(skin.name) : ""
  const nameSize = fitText(context, name, 700, large, room, small)
  const nameWidth = Math.min(room, context.measureText(name).width)
  fitText(context, worn, 600, small, room, Math.round(small * 0.86))
  const [line = ""] = worn ? wrapText(context, worn, room, 1) : []
  const wornFont = context.font
  const words = Math.max(nameWidth, line ? context.measureText(line).width : 0)

  const start = face ? inset + size + size * 0.22 : size * 0.4
  const [width, height] = [start + words + size * 0.4, size + inset * 2]
  const [x, y] = tall ? [edge, edge] : [layout.width - edge - width, layout.height - edge - height]
  plate(context, x, y, width, height)
  if (face) circle(context, face, x + inset, y + inset, size)
  context.textAlign = "left"
  context.fillStyle = TEXT
  context.font = font(700, nameSize)
  context.fillText(name, x + start, y + height / 2 + (line ? -size * 0.03 : nameSize * 0.36))
  if (!line) return
  context.fillStyle = SOFT
  context.font = wornFont
  context.fillText(line, x + start, y + height / 2 + size * 0.36)
}
