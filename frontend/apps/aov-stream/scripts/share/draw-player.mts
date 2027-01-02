/**
 * Draws one player's build of one game: who it was, on which hero, how the game ended for them, and what they held at
 * the end. Chat apps show a card about 300 pixels wide, so it holds pictures and few words; the preview's text has the
 * names of the items (`momentMeta`). The gold of a build is left out, as on the Wiki's cards.
 */
import type { Image, SKRSContext2D } from "@napi-rs/canvas"
import { BUILD_ITEM_SLOTS } from "@aov/ui/lib/build-items"
import { localeText, type LocaleText } from "@aov/ui/lib/locale-text"
import { LINE, circle, font, tile } from "../../../aov-wiki/scripts/share/canvas.mts"
import { STREAM_INK, STREAM_NIGHT, STREAM_SOFT } from "../../../aov-wiki/scripts/share/brand.mts"
import { drawWideArt, readArt, type Art } from "../../../aov-wiki/scripts/share/hero-art.mts"
import { arcanaStones, emblemSet, seatBuild, shownBuild } from "../../src/lib/build-view.ts"
import { kdaWords, seatPlayer, teamOfSide, whereWords, type SharedGame } from "../../src/lib/seo/moment-meta.ts"
import type { GameSeat } from "../../src/lib/shared-moment.ts"
import { clock, findReference, LANE_NAMES, referenceName, UNKNOWN_REFERENCE } from "../../src/lib/tournament-model.ts"
import { shortName } from "../../src/lib/watch-words.ts"
import {
  closeStage,
  darkLogo,
  drawFoot,
  drawTeamLogo,
  EDGE,
  openStage,
  readPicture,
  sideColor,
  write,
  type CardTools,
} from "./stage.mts"

/** The wide artwork of a hero and where the face is in it. */
export type HeroArtReader = (heroId: string) => Promise<{ url: string } | null>

/** The width of the rows at the left of the hero. */
const ROW = 702
const LOGO = 92
const ITEM = { size: 107, gap: 12, corner: 15 }
const SPELL = 84
const EMBLEM = 100
const MINOR = 66
const STONE = 62
/** Where each row stands. */
const AT = { head: 46, items: 190, set: 338, match: 500 }
/** The hero's face where there is no artwork to fill the card with. */
const FACE = { size: 300, x: 830, y: 120 }

/** The pieces of a build that stay on a card: what was held at the end, in its six slots. */
function heldItems({ game }: SharedGame, { seat }: GameSeat) {
  const { held } = seatBuild(shownBuild(seat, game.catalog, null))
  return Array.from(
    { length: BUILD_ITEM_SLOTS },
    (_, at) => findReference(game.catalog, "items", held[at]?.item) ?? null,
  )
}

export async function drawPlayer(
  shared: SharedGame,
  own: GameSeat,
  { picture, owl, locale }: CardTools,
  heroArtOf: HeroArtReader,
): Promise<Buffer> {
  const say = localeText(locale)
  const { game } = shared
  const { catalog } = game
  const { seat } = own
  const team = teamOfSide(shared, own.side)
  const hero = findReference(catalog, "heroes", seat.hero)
  const items = heldItems(shared, own)
  // The emblem that names the set first and larger; older games record only that one.
  const { main = [], secondary = [] } = emblemSet(seat) ?? {}
  const emblems = [...main, ...secondary]
  const stones = arcanaStones(seat, catalog)
  const load = (url: string | null | undefined) => readPicture(picture, url)
  const [art, face, logo, other, itemPictures, spell, emblemPictures, stonePictures] = await Promise.all([
    hero ? heroArtOf(hero.id).then((wide) => readArt(picture, wide, hero.iconUrl)) : null,
    load(hero?.iconUrl),
    load(darkLogo(shared.teams[team])),
    load(darkLogo(shared.teams[team === "A" ? "B" : "A"])),
    Promise.all(items.map((item) => load(item?.iconUrl))),
    load(findReference(catalog, "spells", seat.spell)?.iconUrl),
    Promise.all(emblems.map(({ selection }) => load(findReference(catalog, "enchantments", selection)?.iconUrl))),
    Promise.all(stones.map(({ selection }) => load(findReference(catalog, "arcana", selection)?.iconUrl))),
  ])

  const { canvas, context } = openStage()
  drawHero(context, art, face, sideColor(own.side.side))
  drawName(context, shared, own, logo, say)
  items.forEach((_, at) =>
    tile(context, itemPictures[at] ?? null, EDGE + at * (ITEM.size + ITEM.gap), AT.items, ITEM.size, ITEM.corner),
  )
  drawSet(context, {
    spell: seat.spell ? spell : undefined,
    emblems: emblemPictures,
    stones: stones.map(({ count }, at) => ({ count, image: stonePictures[at] ?? null })),
  })
  drawMatch(context, shared, own, other, say)
  drawFoot(context, whereWords(game, locale), owl)
  return closeStage(canvas)
}

function drawHero(context: SKRSContext2D, art: Art | null, face: Image | null, ring: string) {
  if (art) return drawWideArt(context, art, STREAM_NIGHT)
  if (!face) return
  tile(context, face, FACE.x, FACE.y, FACE.size, 36)
  context.beginPath()
  context.roundRect(FACE.x, FACE.y, FACE.size, FACE.size, 36)
  context.lineWidth = 6
  context.strokeStyle = ring
  context.stroke()
}

/** The player beside their team's logo, over the hero and the lane; the score of their own game at the end of the row. */
function drawName(context: SKRSContext2D, shared: SharedGame, own: GameSeat, logo: Image | null, say: LocaleText) {
  const team = shared.teams[teamOfSide(shared, own.side)]
  drawTeamLogo(context, logo, team, EDGE, AT.head, LOGO)
  const x = EDGE + LOGO + 24
  const end = EDGE + ROW
  const score = kdaWords(own)
  context.font = font(700, 50)
  const room = end - x - (score ? context.measureText(score).width + 32 : 0)
  const name = seatPlayer(shared.game, own) ?? shortName(shared, teamOfSide(shared, own.side))
  write(context, name, x, AT.head + 48, { size: 62, weight: 700, width: room, least: 34 })
  const hero = referenceName(shared.game.catalog, "heroes", own.seat.hero, say(...UNKNOWN_REFERENCE))
  const [vi, en] = LANE_NAMES[own.seat.lane]
  write(context, [hero, say(vi, en), shortName(shared, teamOfSide(shared, own.side))].join(", "), x, AT.head + 88, {
    size: 31,
    color: STREAM_SOFT,
    width: end - x,
  })
  if (score) write(context, score, end, AT.head + 48, { size: 50, weight: 700, align: "right" })
}

type Stone = { count: number; image: Image | null }

/** The talent, the emblems with the main one larger, and the arcana with how many of each, in one row. */
function drawSet(
  context: SKRSContext2D,
  { spell, emblems, stones }: { spell: Image | null | undefined; emblems: (Image | null)[]; stones: Stone[] },
) {
  const middle = AT.set + EMBLEM / 2
  let x = EDGE
  const part = () => {
    context.beginPath()
    context.moveTo(x, middle - 32)
    context.lineTo(x, middle + 32)
    context.lineWidth = 2
    context.strokeStyle = LINE
    context.stroke()
    x += 22
  }
  if (spell !== undefined) {
    circle(context, spell, x, middle - SPELL / 2, SPELL)
    x += SPELL + 22
  }
  if (emblems.length) {
    if (x > EDGE) part()
    emblems.forEach((image, at) => {
      const size = at ? MINOR : EMBLEM
      circle(context, image, x, middle - size / 2, size)
      x += size + 12
    })
    x += 10
  }
  if (!stones.length) return
  if (x > EDGE) part()
  const cell = Math.min(STONE * 2.05, (EDGE + ROW - x) / stones.length)
  const size = Math.min(STONE, cell * 0.56)
  stones.forEach(({ count, image }, at) => {
    const left = x + at * cell
    if (image) context.drawImage(image, left, middle - size / 2, size, size)
    write(context, `×${count}`, left + size + 3, middle + size * 0.17, {
      size: size * 0.46,
      weight: 700,
      color: STREAM_INK,
    })
  })
}

/** Whether the player won, the game's number, and the two teams of the match. */
function drawMatch(context: SKRSContext2D, shared: SharedGame, own: GameSeat, other: Image | null, say: LocaleText) {
  const team = teamOfSide(shared, own.side)
  const { winner, game } = shared.chapter
  const { number, durationSeconds } = game.content
  const size = 40
  const baseline = AT.match + 14
  const put = (words: string, x: number, color = STREAM_INK, weight: 600 | 700 = 700) =>
    x + write(context, words, x, baseline, { size, weight, color })
  let x = EDGE
  if (winner) x = put(winner === team ? say("Thắng", "Won") : say("Thua", "Lost"), x) + 14
  const which = winner ? say(`ván ${number} gặp`, `game ${number} vs`) : say(`Ván ${number} gặp`, `Game ${number} vs`)
  x = put(which, x, STREAM_SOFT, 600) + 16
  const against = team === "A" ? "B" : "A"
  if (other) {
    drawTeamLogo(context, other, shared.teams[against], x, baseline - size * 0.36 - 26, 52)
    x += 52 + 12
  }
  x = put(shortName(shared, against), x) + 24
  if (durationSeconds) put(clock(durationSeconds), x, STREAM_SOFT, 600)
}
