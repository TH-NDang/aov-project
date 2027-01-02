/**
 * Draws one player's build of one game: who it was, on which hero, what they held at the end, the parts its look asks for
 * and how the game ended for them (ADR-104). The wide picture is the preview of the link. Chat apps show it about 300
 * pixels wide, so the usual look holds large pictures and few words; the preview's text has the names of the items
 * (`momentMeta`). The upright one is saved for a feed or a story and has room for everything. The hero's artwork has its
 * own part of either with nothing on it. The gold of a build is left out, as on the Wiki's cards, and a skin is not named:
 * nobody recorded which one the player wore.
 */
import type { Image, SKRSContext2D } from "@napi-rs/canvas"
import { BUILD_ITEM_SLOTS } from "@aov/ui/lib/build-items"
import { localeText, type LocaleText } from "@aov/ui/lib/locale-text"
import { circle, drawable, font, tile } from "../../../aov-wiki/scripts/share/canvas.mts"
import { STREAM_INK, STREAM_NIGHT, STREAM_SOFT } from "../../../aov-wiki/scripts/share/brand.mts"
import {
  drawPortrait,
  drawWideArt,
  fade,
  fill,
  isLandscape,
  readArt,
  type Art,
  type WidePlace,
} from "../../../aov-wiki/scripts/share/hero-art.mts"
import { arcanaRow, drawBeside, rule, underneath, type Row } from "../../../aov-wiki/scripts/share/rows.mts"
import type { Reference, Selection } from "@aov/community-contracts"
import { arcanaStones, emblemSet, shownBuild } from "../../src/lib/build-view.ts"
import { laneInline } from "../../src/lib/feed-words.ts"
import { kdaWords, seatPlayer, teamOfSide, whereParts, type SharedGame } from "../../src/lib/seo/moment-meta.ts"
import type { LookPart, NamedPart, PlayerLook } from "../../src/lib/player-look.ts"
import type { GameSeat } from "../../src/lib/shared-moment.ts"
import { clock, findReference, referenceName, UNKNOWN_REFERENCE } from "../../src/lib/tournament-model.ts"
import { shortName } from "../../src/lib/watch-words.ts"
import {
  closeStage,
  darkLogo,
  drawBrand,
  drawTeamLogo,
  EDGE,
  openStage,
  readPicture,
  sideColor,
  TALL_STAGE,
  write,
  type CardTools,
} from "./stage.mts"

/** A picture of a hero with the face in it: their wide artwork, or the upright portrait where there is none. */
export type HeroPicture = Parameters<typeof readArt>[1]
/** The wide artwork of a hero. */
export type HeroArtReader = (heroId: string) => Promise<HeroPicture>
/** What a skin of a hero looks like, with its upright portrait, which tells where the face is; null for none of theirs. */
export type SkinArtReader = (
  skinKey: string,
  heroCode: string,
) => Promise<{ art?: HeroPicture; portrait?: string } | null>

/** The sizes of one shape of the picture, whose rows stand one under the other, `row` wide from `left`. */
interface Shape {
  left: number
  row: number
  name: { logo: number; size: number; hero: number }
  item: { size: number; gap: number; corner: number; words: number }
  /** The spell and the emblems; `words` is the size of a name beside them. */
  kit: { size: number; gap: number; words: number }
  arcana: { size: number; named: number; words: number }
  /** An item of the buying order with its time under it. */
  order: { size: number; gap: number; corner: number; words: number }
  result: number
  /** The round and the tournament, a line each: together they would be too small to read. */
  where: { size: number; line: number }
  gap: number
}

const WIDE: Shape = {
  left: EDGE,
  row: 560,
  name: { logo: 96, size: 70, hero: 32 },
  item: { size: 86, gap: 9, corner: 13, words: 18 },
  kit: { size: 68, gap: 10, words: 22 },
  arcana: { size: 54, named: 44, words: 20 },
  order: { size: 42, gap: 6, corner: 7, words: 16 },
  result: 42,
  where: { size: 27, line: 35 },
  gap: 22,
}
const TALL: Shape = {
  left: 60,
  row: 960,
  name: { logo: 124, size: 84, hero: 38 },
  item: { size: 142, gap: 21, corner: 20, words: 26 },
  kit: { size: 92, gap: 14, words: 30 },
  arcana: { size: 74, named: 62, words: 27 },
  order: { size: 72, gap: 13, corner: 11, words: 24 },
  result: 48,
  where: { size: 30, line: 40 },
  gap: 36,
}

/** The usual wide look: six items in two rows, the spell and the main emblem at the end of each. */
const GRID = { size: 108, gap: 12, corner: 15, round: 88, named: 70, words: 19 }
/** The same with the items named: two columns of pictures with their names beside them. */
const LIST = { size: 54, gap: 6, corner: 9, words: 21 }
/** Where the parts of the wide picture stand: its words as baselines, and the room its pieces share. */
const AT = { head: 108, pieces: [228, 460], result: 517, where: 594 } as const
/** The artwork begins where the rows end and is clear soon after, its face in the middle of what is left. */
const ART: WidePlace = { x: 910, from: 620, latest: 690, fade: [620, 760] }
/** The least height the artwork of the upright picture keeps, and how far over the first row it is gone. */
const TALL_ART = { least: 500, fade: 190, portrait: 760 }
/** The hero's face where there is no artwork to fill the card with. */
const FACE = { size: 320, corner: 36 }

/** A piece of a build with its picture. */
type Piece = { name: string; image: Image | null }

/** What was recorded of the player, as far as the look shows it. */
interface Kit {
  items: Piece[]
  spell: Piece | null
  /** The main branch, its highest tier first, and the secondary one; one of them where no more is known. */
  emblems: [main: Piece[], secondary: Piece[]]
  arcana: (Piece & { count: number })[]
  order: { image: Image | null; at: number | null; gone: boolean }[]
}

async function readKit({ game }: SharedGame, { seat }: GameSeat, parts: readonly LookPart[], tools: CardTools) {
  const { catalog } = game
  const say = localeText(tools.locale)
  const load = (reference: Reference | undefined) => readPicture(tools.picture, reference?.iconUrl)
  const piece = async (
    kind: "items" | "spells" | "enchantments" | "arcana",
    selection: Selection | null | undefined,
  ): Promise<Piece> => ({
    name: selection ? referenceName(catalog, kind, selection, say(...UNKNOWN_REFERENCE)) : "",
    image: await load(selection ? findReference(catalog, kind, selection) : undefined),
  })
  const shows = (part: LookPart) => parts.includes(part)
  const build = shownBuild(seat, catalog, null)
  // What was bought for protection comes after the build itself and has the slots it left.
  const held = build?.end ?? []
  const emblems = shows("emblems") ? emblemSet(seat) : null
  const spell = shows("spell") && seat.spell?.id ? seat.spell : null
  const all = <T, R>(list: readonly T[] | undefined, read: (entry: T) => Promise<R>) =>
    Promise.all((list ?? []).map(read))
  const [items, spellPiece, main, secondary, arcana, order] = await Promise.all([
    all(
      Array.from({ length: BUILD_ITEM_SLOTS }, (_, at) => held[at]?.item),
      (item) => piece("items", item),
    ),
    spell ? piece("spells", spell) : null,
    all(emblems?.main, ({ selection }) => piece("enchantments", selection)),
    all(emblems?.secondary, ({ selection }) => piece("enchantments", selection)),
    all(shows("arcana") ? arcanaStones(seat, catalog) : [], async ({ selection, count }) => ({
      ...(await piece("arcana", selection)),
      count,
    })),
    all(shows("order") ? build?.path : [], async ({ item, atSeconds, fate }) => ({
      image: (await piece("items", item)).image,
      at: atSeconds,
      gone: fate !== "HELD",
    })),
  ])
  return { items, spell: spellPiece, emblems: [main, secondary], arcana, order } satisfies Kit
}

export async function drawPlayer(
  shared: SharedGame,
  own: GameSeat & { look: PlayerLook },
  tools: CardTools,
  heroArtOf: HeroArtReader,
  { skinArtOf, tall = false }: { skinArtOf?: SkinArtReader; tall?: boolean } = {},
): Promise<Buffer> {
  const { picture, owl, locale } = tools
  const say = localeText(locale)
  const { game } = shared
  const { seat, look } = own
  const team = shared.teams[teamOfSide(shared, own.side)]
  const hero = findReference(game.catalog, "heroes", seat.hero)
  const load = (url: string | null | undefined) => readPicture(picture, url)
  const artOf = async () => {
    const skin = look.skin && hero?.code ? await skinArtOf?.(look.skin, hero.code) : null
    const worn = skin && (await readArt(picture, skin.art, skin.portrait))
    return worn || (hero ? readArt(picture, await heroArtOf(hero.id), hero.iconUrl) : null)
  }
  const [art, face, logo, kit] = await Promise.all([
    artOf(),
    load(hero?.iconUrl),
    load(darkLogo(team)),
    readKit(shared, own, look.parts, tools),
  ])

  const { canvas, context } = openStage(tall ? TALL_STAGE : undefined)
  const name = (shape: Shape, y: number) => drawName(context, shared, own, logo, say, shape, y)
  const result = resultWords(shared, own, say)
  const where = whereParts(game, locale)
  const ring = sideColor(own.side.side)

  if (!tall) {
    if (art) drawWideArt(context, art, STREAM_NIGHT, ART)
    else if (face) drawFace(context, face, ring, 780, 155)
    drawBrand(context, owl, "left")
    name(WIDE, AT.head)
    const [top, foot] = AT.pieces
    // Without the longer parts there is room for larger pictures, or for names beside them that a reader can read.
    const few = !kit.arcana.length && !kit.order.length
    const largeRows = look.names.includes("items") ? listRows : gridRows
    const { rows, height, fit } = fitted(
      (row) => (few ? largeRows(context, kit, look.names) : pieceRows(context, kit, look.names, { ...WIDE, row })),
      WIDE,
      foot - top,
    )
    stand(context, rows, WIDE, Math.round((top + foot - height * fit) / 2), fit)
    write(context, result, WIDE.left, AT.result, { size: WIDE.result, weight: 700, width: WIDE.row, least: 28 })
    drawWhere(context, where, WIDE, AT.where, WIDE.row)
    return closeStage(canvas)
  }

  const { left, row } = TALL
  const foot = TALL_STAGE.height - left
  const wherePart = (where.length - 1) * TALL.where.line
  const rowsIn = (room: number): Row[] => [
    { height: TALL.name.logo, draw: (y) => name({ ...TALL, left: 0, row: room }, y) },
    {
      height: TALL.result * 0.76,
      gap: TALL.gap * 0.9,
      draw: (y) =>
        void write(context, result, 0, y + TALL.result * 0.76, {
          size: TALL.result,
          weight: 700,
          width: room,
          least: 32,
        }),
    },
    ...pieceRows(context, kit, look.names, { ...TALL, row: room }),
  ]
  const most = foot - wherePart - TALL.where.size - TALL.gap
  const { rows, height, fit } = fitted(rowsIn, TALL, most - TALL_ART.least)
  const top = most - height * fit
  if (art) drawTallArt(context, art, top)
  else if (face) drawFace(context, face, ring, (TALL_STAGE.width - FACE.size) / 2, (top - FACE.size) / 2)
  stand(context, rows, TALL, top, fit)
  drawWhere(context, where, TALL, foot, row * 0.62)
  drawBrand(context, owl, "right", foot)
  return closeStage(canvas)
}

const heightOf = (rows: readonly Row[], gap: number) =>
  rows.reduce((sum, row, at) => sum + (at ? (row.gap ?? gap) : 0) + row.height, 0)

/** How small rows may get for the sake of a name that is cut. */
const NAMES_LEAST = 0.8

/** Rows too high for their room, or with names cut short, are drawn smaller together, and laid out as much wider. */
function fitted(rowsIn: (width: number) => Row[], { row, gap }: Shape, room: number) {
  let [fit, rows] = [1, rowsIn(row)]
  const tight = () =>
    (heightOf(rows, gap) * fit > room && fit > 0.5) || (rows.some(({ cut }) => cut) && fit > NAMES_LEAST)
  while (tight()) {
    fit -= 0.02
    rows = rowsIn(row / fit)
  }
  return { rows, fit, height: heightOf(rows, gap) }
}

/** Draws rows one under the other from `top` on. */
function stand(context: SKRSContext2D, rows: readonly Row[], { left, gap }: Shape, top: number, fit: number) {
  context.save()
  context.translate(left, top)
  context.scale(fit, fit)
  let y = 0
  rows.forEach((row, at) => {
    y += at ? (row.gap ?? gap) : 0
    row.draw(y)
    y += row.height
  })
  context.restore()
}

/** The pieces of the build in their rows, each from the left edge of the place they are drawn at. */
function pieceRows(context: SKRSContext2D, kit: Kit, names: readonly NamedPart[], shape: Shape): Row[] {
  const named = (part: NamedPart) => names.includes(part)
  return [
    itemRow(context, kit.items, named("items"), shape),
    ...kitRows(context, kit, named, shape),
    ...orderRow(context, kit.order, shape),
  ]
}

/** Three items a row, with the spell after the first three and the main emblem after the others. */
function gridRows(context: SKRSContext2D, { items, spell, emblems }: Kit, names: readonly NamedPart[]): Row[] {
  const step = GRID.size + GRID.gap
  const rounds = [
    { piece: spell, told: names.includes("spell") },
    { piece: emblems[0][0] ?? null, told: names.includes("emblems") },
  ]
  return rounds.map(({ piece, told }, line) => ({
    height: GRID.size,
    gap: GRID.gap,
    draw: (y) => {
      items
        .slice(line * 3, line * 3 + 3)
        .forEach(({ image }, at) => tile(context, image, at * step, y, GRID.size, GRID.corner))
      if (!piece) return
      const size = told ? GRID.named : GRID.round
      const x = 3 * step + 16
      if (!told) return circle(context, piece.image, x, y + (GRID.size - size) / 2, size)
      const room = WIDE.row - x
      circle(context, piece.image, x + (room - size) / 2, y, size)
      write(context, piece.name, x + room / 2, y + GRID.size - 5, { size: GRID.words, align: "center", width: room })
    },
  }))
}

/** The items in two columns with their names, then the spell and the main emblem. */
function listRows(context: SKRSContext2D, { items, spell, emblems }: Kit, names: readonly NamedPart[]): Row[] {
  const { size, gap, corner, words } = LIST
  const rounds = [
    { piece: spell, told: names.includes("spell") },
    { piece: emblems[0][0] ?? null, told: names.includes("emblems") },
  ].filter(({ piece }) => piece)
  const cells = [...items.map((piece) => ({ piece, told: true })), ...rounds]
  const cell = WIDE.row / 2
  return Array.from({ length: Math.ceil(cells.length / 2) }, (_, line) => ({
    height: size,
    gap,
    draw: (y) =>
      cells.slice(line * 2, line * 2 + 2).forEach(({ piece, told }, at) => {
        const x = at * cell
        if (line * 2 < items.length) tile(context, piece!.image, x, y, size, corner)
        else circle(context, piece!.image, x, y, size)
        if (told) drawBeside(context, piece!.name, words, x + size + 14, y + size / 2, cell - size - 28)
      }),
  }))
}

/** The six items side by side, with their names under them. */
function itemRow(
  context: SKRSContext2D,
  items: readonly Piece[],
  told: boolean,
  { row, item: { size, gap, corner, words } }: Shape,
): Row {
  const cell = told ? (row + gap) / BUILD_ITEM_SLOTS : size + gap
  const names = items.map(({ name }) => (told ? name : ""))
  const under = underneath(context, names, words, cell - gap, "left")
  return {
    height: size + under.height,
    cut: under.cut,
    draw: (y) =>
      items.forEach(({ image }, at) => {
        tile(context, image, at * cell, y, size, corner)
        under.draw(at, at * cell, y + size)
      }),
  }
}

/**
 * The spell, the main branch of the emblems and the secondary one, with a line between them; then the arcana, on the
 * same row where they have room there.
 */
function kitRows(context: SKRSContext2D, kit: Kit, named: (part: NamedPart) => boolean, shape: Shape): Row[] {
  const {
    row,
    arcana,
    kit: { size, gap, words },
  } = shape
  const groups = [
    { pieces: kit.spell ? [kit.spell] : [], told: named("spell") },
    { pieces: kit.emblems[0], told: named("emblems") },
    { pieces: kit.emblems[1], told: named("emblems") },
  ].filter(({ pieces }) => pieces.length)
  const between = gap * 2
  const placed: { piece: Piece; x: number; words: number }[] = []
  const lines: number[] = []
  let x = 0
  const many = groups.reduce((sum, { pieces }) => sum + pieces.length, 0)
  const room = (row - between * (groups.length - 1) * 2) / Math.max(1, many) - size - gap * 2
  groups.forEach(({ pieces, told }, group) => {
    if (group) {
      lines.push(x + between - gap)
      x += between * 2 - gap
    }
    for (const piece of pieces) {
      const width = told ? Math.min(room, wordsWidth(context, piece.name, words)) : 0
      placed.push({ piece, x, words: width })
      x += size + (width ? width + gap : 0) + gap
    }
  })
  const kitRow: Row = {
    height: size,
    draw: (y) => {
      for (const at of lines) rule(context, [at, y + size * 0.12], [at, y + size * 0.88])
      for (const { piece, x: from, words: width } of placed) {
        circle(context, piece.image, from, y, size)
        if (width) drawBeside(context, piece.name, words, from + size + gap, y + size / 2, width)
      }
    },
  }
  const stones = (left: number, width: number) =>
    arcanaRow(
      context,
      kit.arcana,
      kit.arcana.map(({ image }) => image),
      { left, row: width, arcana },
      named("arcana"),
    )
  if (!placed.length) return stones(0, row)
  const start = x + between * 2 - gap
  const fits = !named("arcana") && row - start >= kit.arcana.length * arcana.size * 2
  if (!kit.arcana.length || !fits) return [kitRow, ...stones(0, row)]
  const [own] = stones(start, row - start)
  return [
    {
      height: size,
      draw: (y) => {
        kitRow.draw(y)
        rule(context, [x + between - gap, y + size * 0.12], [x + between - gap, y + size * 0.88])
        own!.draw(y + (size - own!.height) / 2)
      },
    },
  ]
}

/** Every item in the order bought with its time; one that was gone by the end is dimmed. */
function orderRow(
  context: SKRSContext2D,
  order: Kit["order"],
  { row, order: { size, gap, corner, words } }: Shape,
): Row[] {
  if (!order.length) return []
  const lines = Math.ceil(order.length / Math.floor((row + gap) / (size + gap)))
  const columns = Math.ceil(order.length / lines)
  const told = order.some(({ at }) => at != null) ? Math.round(words * 1.35) : 0
  const step = size + told + gap * 1.4
  return [
    {
      height: step * lines - gap * 1.4,
      draw: (top) =>
        order.forEach(({ image, at, gone }, index) => {
          const x = (index % columns) * (size + gap)
          const y = top + Math.floor(index / columns) * step
          context.save()
          if (gone) context.globalAlpha = 0.5
          tile(context, image, x, y, size, corner)
          context.restore()
          if (at != null)
            write(context, clock(at), x + size / 2, y + size + words * 1.15, {
              size: words,
              align: "center",
              color: gone ? STREAM_SOFT : STREAM_INK,
              width: size + gap - 2,
            })
        }),
    },
  ]
}

/** How wide a name stands in one line, a little room included. */
function wordsWidth(context: SKRSContext2D, name: string, size: number) {
  context.font = font(600, size)
  return Math.ceil(context.measureText(drawable(name)).width) + 2
}

/** The artwork over the head of the upright picture, whole as far as it goes, for rows that begin at `rows`. */
function drawTallArt(context: SKRSContext2D, art: Art, rows: number) {
  const { width } = TALL_STAGE
  const height = Math.round(rows + 30)
  if (isLandscape(art.image)) fill(context, art, { x: 0, width, height }, width / 2)
  else drawPortrait(context, art, width, height, TALL_ART.portrait, STREAM_NIGHT)
  fade(context, [0, rows - 10], [0, rows - TALL_ART.fade], width, height, STREAM_NIGHT)
}

function drawFace(context: SKRSContext2D, face: Image, ring: string, x: number, y: number) {
  const { size, corner } = FACE
  tile(context, face, x, y, size, corner)
  context.beginPath()
  context.roundRect(x, y, size, size, corner)
  context.lineWidth = 6
  context.strokeStyle = ring
  context.stroke()
}

/** The player beside their team's logo, over the hero and the lane. */
function drawName(
  context: SKRSContext2D,
  shared: SharedGame,
  own: GameSeat,
  logo: Image | null,
  say: LocaleText,
  { left, row, name: { logo: size, size: large, hero: small } }: Shape,
  y: number,
) {
  const team = teamOfSide(shared, own.side)
  drawTeamLogo(context, logo, shared.teams[team], left, y, size)
  const x = left + size + large * 0.32
  const width = left + row - x
  const name = seatPlayer(shared.game, own) ?? shortName(shared, team)
  write(context, name, x, y + size * 0.56, { size: large, weight: 700, width, least: large / 2 })
  const hero = referenceName(shared.game.catalog, "heroes", own.seat.hero, say(...UNKNOWN_REFERENCE))
  const lane = laneInline(own.seat.lane, say)
  write(context, [hero, lane].join(", "), x, y + size * 0.96, { size: small, color: STREAM_SOFT, width })
}

/** The round and the tournament over each other, the last one on `baseline`. */
function drawWhere(
  context: SKRSContext2D,
  where: readonly string[],
  { left, where: { size, line } }: Shape,
  baseline: number,
  width: number,
) {
  where.forEach((words, at) =>
    write(context, words, left, baseline - (where.length - 1 - at) * line, {
      size,
      color: STREAM_SOFT,
      width,
      least: 20,
    }),
  )
}

/** How the game ended for the player and against whom, with their own score where it is recorded. */
function resultWords(shared: SharedGame, own: GameSeat, say: LocaleText) {
  const team = teamOfSide(shared, own.side)
  const { winner, number } = shared.chapter
  const other = shortName(shared, team === "A" ? "B" : "A")
  const ended = !winner
    ? say(`Ván ${number} gặp ${other}`, `Game ${number} vs ${other}`)
    : winner === team
      ? say(`Thắng ván ${number} gặp ${other}`, `Won game ${number} vs ${other}`)
      : say(`Thua ván ${number} gặp ${other}`, `Lost game ${number} vs ${other}`)
  return [ended, kdaWords(own)].filter(Boolean).join(", ")
}
