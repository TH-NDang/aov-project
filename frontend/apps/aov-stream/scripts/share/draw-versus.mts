/**
 * Draws one teamfight or a whole game as one sentence a reader gets at a glance: who won it, by how much and against
 * whom, beside the winner's logo, over the heroes of both teams with the winner's first and the other's dimmed. An even
 * fight, or a game whose winner is not known, shows both logos and nobody dimmed. A fight tells the lives each team
 * took, not who fell: the record does not say that.
 */
import type { Image, SKRSContext2D } from "@napi-rs/canvas"
import { localeText, type LocaleText } from "@aov/ui/lib/locale-text"
import { tile } from "../../../aov-wiki/scripts/share/canvas.mts"
import { STREAM_INK, STREAM_SOFT } from "../../../aov-wiki/scripts/share/brand.mts"
import { killsOf, whereWords, type SharedGame } from "../../src/lib/seo/moment-meta.ts"
import { clock, findReference, orderedParticipants } from "../../src/lib/tournament-model.ts"
import type { WatchFight, WatchTeam } from "../../src/lib/watch-types.ts"
import { fightOutcome, fightTook, shortName, type Grown } from "../../src/lib/watch-words.ts"
import {
  closeStage,
  darkLogo,
  drawBrand,
  drawTeamLogo,
  drawWhere,
  EDGE,
  openStage,
  readPicture,
  sideColor,
  WIDTH,
  write,
  type CardTools,
} from "./stage.mts"

/** Where each row stands; the words as baselines. */
const AT = { logo: 122, said: 232, more: 292, took: 340, heroes: 394 }
const LOGO = 208
/** Two logos side by side, where neither team came out ahead. */
const PAIR = { size: 150, gap: 16 }
/** The ten heroes in one row, parted in the middle. */
const HERO = { gap: 9, part: 30, corner: 16 }
const HERO_SIZE = (WIDTH - EDGE * 2 - HERO.part - HERO.gap * 8) / 10

const other = (team: WatchTeam): WatchTeam => (team === "A" ? "B" : "A")

/** What a card says: its sentence, the line under it, and what was taken. */
type Told = { ahead: WatchTeam | null; said: string; more: string; took: string | null }

/** The team a card is about against the other, or both where it is about neither. */
const against = (shared: SharedGame, ahead: WatchTeam | null, say: LocaleText) =>
  ahead
    ? say(`gặp ${shortName(shared, other(ahead))}`, `vs ${shortName(shared, other(ahead))}`)
    : say(
        `${shortName(shared, "A")} gặp ${shortName(shared, "B")}`,
        `${shortName(shared, "A")} vs ${shortName(shared, "B")}`,
      )

const capital = (words: string) => words.charAt(0).toLocaleUpperCase("vi-VN") + words.slice(1)

export function drawFight(shared: SharedGame, fight: WatchFight, tools: CardTools, grown: Grown) {
  const say = localeText(tools.locale)
  const { outcome, count } = fightOutcome(fight, shared, say)
  const { number } = shared.chapter
  const ahead = fight.trade ? null : fight.team
  const facing = against(shared, ahead, say)
  return drawTold(shared, tools, {
    ahead,
    said: [outcome, count].filter(Boolean).join(" "),
    more: say(
      `Giao tranh phút ${clock(fight.from)}, ván ${number} ${facing}`,
      `Teamfight at ${clock(fight.from)}, game ${number} ${facing}`,
    ),
    took: capital(fightTook(fight, shared, say, { grown, told: ahead }).join(", ")) || null,
  })
}

export function drawGame(shared: SharedGame, tools: CardTools) {
  const say = localeText(tools.locale)
  const { number, winner, game } = shared.chapter
  const kills = killsOf(shared)
  const mvp = game.content.mvpPlayerId && game.players[game.content.mvpPlayerId]?.nickname
  const first = winner ?? "A"
  return drawTold(shared, tools, {
    ahead: winner,
    said: winner
      ? say(`${shortName(shared, winner)} thắng ván ${number}`, `${shortName(shared, winner)} won game ${number}`)
      : say(`Ván ${number}`, `Game ${number}`),
    more: [
      capital(against(shared, winner, say)),
      kills && say(`mạng ${kills[first]}–${kills[other(first)]}`, `kills ${kills[first]}–${kills[other(first)]}`),
      mvp && `MVP ${mvp}`,
    ]
      .filter(Boolean)
      .join(", "),
    took: null,
  })
}

async function drawTold(shared: SharedGame, { picture, owl, locale }: CardTools, told: Told) {
  const { game, chapter } = shared
  // The winner first; where there is none the blue side, as in the room and on the map.
  const first = told.ahead ?? (chapter.sides.B === "BLUE" ? "B" : "A")
  const order = [first, other(first)] as const
  const load = (url: string | null | undefined) => readPicture(picture, url)
  const [logos, faces] = await Promise.all([
    Promise.all(order.map((team) => load(darkLogo(shared.teams[team])))),
    Promise.all(
      order.map((team) => {
        const side = game.content.sides.find((one) => one.side === chapter.sides[team])
        return Promise.all(
          orderedParticipants(side?.participants ?? []).map((seat) =>
            load(findReference(game.catalog, "heroes", seat.hero)?.iconUrl),
          ),
        )
      }),
    ),
  ])

  const { canvas, context } = openStage()
  drawBrand(context, owl)
  let x = EDGE
  if (told.ahead) {
    drawTeamLogo(context, logos[0] ?? null, shared.teams[first], x, AT.logo, LOGO)
    x += LOGO
  } else
    order.forEach((team, at) => {
      if (at) x += PAIR.gap
      drawTeamLogo(context, logos[at] ?? null, shared.teams[team], x, AT.logo + (LOGO - PAIR.size) / 2, PAIR.size)
      x += PAIR.size
    })
  drawSaid(context, told, x + 40)
  order.forEach((team, at) => {
    const start = EDGE + at * (HERO_SIZE * 5 + HERO.gap * 4 + HERO.part)
    context.globalAlpha = told.ahead && at ? 0.5 : 1
    faces[at]!.forEach((face, seat) =>
      drawFace(context, face, start + seat * (HERO_SIZE + HERO.gap), sideColor(chapter.sides[team])),
    )
    context.globalAlpha = 1
  })
  drawWhere(context, whereWords(game, locale), WIDTH - EDGE * 2)
  return closeStage(canvas)
}

/** The sentence as large as its room lets it be, over the softer line; without anything taken both stand lower. */
function drawSaid(context: SKRSContext2D, { said, more, took }: Told, x: number) {
  const width = WIDTH - EDGE - x
  const down = took ? -14 : 12
  write(context, said, x, AT.said + down, { size: 104, weight: 700, width, least: 52 })
  write(context, more, x, AT.more + down, { size: 38, color: STREAM_SOFT, width, least: 26 })
  if (took) write(context, took, x, AT.took, { size: 38, color: STREAM_INK, width, least: 26 })
}

/** A hero in a line of the color of its side. */
function drawFace(context: SKRSContext2D, face: Image | null, x: number, color: string) {
  tile(context, face, x, AT.heroes, HERO_SIZE, HERO.corner)
  context.beginPath()
  context.roundRect(x, AT.heroes, HERO_SIZE, HERO_SIZE, HERO.corner)
  context.lineWidth = 4
  context.strokeStyle = color
  context.stroke()
}
