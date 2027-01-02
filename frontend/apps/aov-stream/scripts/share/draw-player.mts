/**
 * Draws one player's build of one game: who it was, on which hero, what they held at the end with the spell and the main
 * emblem, and how the game ended for them. Chat apps show a card about 300 pixels wide, so it holds large pictures and
 * few words; the preview's text has the names of the items (`momentMeta`). The hero's artwork has the right half of the
 * card with nothing on it. The gold of a build is left out, as on the Wiki's cards.
 */
import type { Image, SKRSContext2D } from "@napi-rs/canvas"
import { BUILD_ITEM_SLOTS } from "@aov/ui/lib/build-items"
import { localeText, type LocaleText } from "@aov/ui/lib/locale-text"
import { circle, tile } from "../../../aov-wiki/scripts/share/canvas.mts"
import { STREAM_NIGHT, STREAM_SOFT } from "../../../aov-wiki/scripts/share/brand.mts"
import { drawWideArt, readArt, type Art, type WidePlace } from "../../../aov-wiki/scripts/share/hero-art.mts"
import { emblemSet, seatBuild, shownBuild } from "../../src/lib/build-view.ts"
import { laneInline } from "../../src/lib/feed-words.ts"
import { kdaWords, seatPlayer, teamOfSide, whereParts, type SharedGame } from "../../src/lib/seo/moment-meta.ts"
import type { GameSeat } from "../../src/lib/shared-moment.ts"
import { findReference, referenceName, UNKNOWN_REFERENCE } from "../../src/lib/tournament-model.ts"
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
  write,
  type CardTools,
} from "./stage.mts"

/** The wide artwork of a hero and where the face is in it. */
export type HeroArtReader = (heroId: string) => Promise<{ url: string } | null>

/** The width of the rows at the left of the hero, whose artwork keeps the rest of the card to itself. */
const ROW = 560
const LOGO = 96
/** Six items in two rows, the spell and the main emblem at the end of each. */
const ITEM = { size: 108, gap: 12, corner: 15 }
const ROUND = 88
/** Where each row stands; the words as baselines. */
const AT = { head: 108, items: 232, result: 517, where: 594 }
/** The round and the tournament, a line each: together they would be too small to read. */
const WHERE = { size: 27, line: 35 }
/** The artwork begins where the rows end and is clear soon after, its face in the middle of what is left. */
const ART: WidePlace = { x: 910, from: 620, latest: 690, fade: [620, 760] }
/** The hero's face where there is no artwork to fill the card with. */
const FACE = { size: 320, x: 780, y: 155 }

/** The pieces of a build that stay on a card: what was held at the end, in its six slots. */
function slots({ game }: SharedGame, { seat }: GameSeat) {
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
  const team = shared.teams[teamOfSide(shared, own.side)]
  const hero = findReference(catalog, "heroes", seat.hero)
  const items = slots(shared, own)
  const emblem = emblemSet(seat)?.main[0]
  const load = (url: string | null | undefined) => readPicture(picture, url)
  const [art, face, logo, itemPictures, rounds] = await Promise.all([
    hero ? heroArtOf(hero.id).then((wide) => readArt(picture, wide, hero.iconUrl)) : null,
    load(hero?.iconUrl),
    load(darkLogo(team)),
    Promise.all(items.map((item) => load(item?.iconUrl))),
    Promise.all([
      seat.spell && load(findReference(catalog, "spells", seat.spell)?.iconUrl),
      emblem && load(findReference(catalog, "enchantments", emblem.selection)?.iconUrl),
    ]),
  ])

  const { canvas, context } = openStage()
  drawHero(context, art, face, sideColor(own.side.side))
  drawBrand(context, owl, "left")
  drawName(context, shared, own, logo, say)
  const step = ITEM.size + ITEM.gap
  itemPictures.forEach((image, at) =>
    tile(context, image, EDGE + (at % 3) * step, AT.items + Math.floor(at / 3) * step, ITEM.size, ITEM.corner),
  )
  rounds.forEach((image, at) => {
    if (image) circle(context, image, EDGE + 3 * step + 16, AT.items + at * step + (ITEM.size - ROUND) / 2, ROUND)
  })
  write(context, resultWords(shared, own, say), EDGE, AT.result, { size: 42, weight: 700, width: ROW, least: 28 })
  const where = whereParts(game, locale)
  where.forEach((words, at) =>
    write(context, words, EDGE, AT.where - (where.length - 1 - at) * WHERE.line, {
      size: WHERE.size,
      color: STREAM_SOFT,
      width: ROW,
      least: 20,
    }),
  )
  return closeStage(canvas)
}

function drawHero(context: SKRSContext2D, art: Art | null, face: Image | null, ring: string) {
  if (art) return drawWideArt(context, art, STREAM_NIGHT, ART)
  if (!face) return
  tile(context, face, FACE.x, FACE.y, FACE.size, 36)
  context.beginPath()
  context.roundRect(FACE.x, FACE.y, FACE.size, FACE.size, 36)
  context.lineWidth = 6
  context.strokeStyle = ring
  context.stroke()
}

/** The player beside their team's logo, over the hero and the lane. */
function drawName(context: SKRSContext2D, shared: SharedGame, own: GameSeat, logo: Image | null, say: LocaleText) {
  const team = teamOfSide(shared, own.side)
  drawTeamLogo(context, logo, shared.teams[team], EDGE, AT.head, LOGO)
  const x = EDGE + LOGO + 22
  const width = EDGE + ROW - x
  const name = seatPlayer(shared.game, own) ?? shortName(shared, team)
  write(context, name, x, AT.head + 54, { size: 70, weight: 700, width, least: 34 })
  const hero = referenceName(shared.game.catalog, "heroes", own.seat.hero, say(...UNKNOWN_REFERENCE))
  write(context, [hero, laneInline(own.seat.lane, say)].join(", "), x, AT.head + 92, {
    size: 32,
    color: STREAM_SOFT,
    width,
  })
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
