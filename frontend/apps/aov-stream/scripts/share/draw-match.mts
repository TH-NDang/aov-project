/**
 * Draws a whole match: both teams, the score or when they meet, the round and the tournament. A finished match shows
 * who won each game and its best player as well, where its games are published.
 */
import type { Image, SKRSContext2D } from "@napi-rs/canvas"
import type { PublishedGame } from "@aov/community-contracts"
import { localeText, type LocaleText } from "@aov/ui/lib/locale-text"
import { cover, font, LINE, PANEL } from "../../../aov-wiki/scripts/share/canvas.mts"
import { STREAM_INK, STREAM_SOFT } from "../../../aov-wiki/scripts/share/brand.mts"
import { mvpOf } from "../../src/lib/crew-model.ts"
import type { MatchCard } from "../../src/lib/seo/match-card.ts"
import {
  closeStage,
  darkLogo,
  drawFoot,
  drawTeamLogo,
  EDGE,
  HEIGHT,
  openStage,
  readPicture,
  WIDTH,
  write,
  type CardTools,
} from "./stage.mts"

/** What the games of a match add to its picture: who won each, by number, and its best player. */
export type MatchStory = { won: (0 | 1 | null)[]; mvp: { honour: string; name: string } | null }

/** Where each row stands; a match without games to tell of leaves their row free, so its teams stand lower. */
const LOWER = 34
const AT = { round: 82, tournament: 126, logos: 168, names: 412, games: 446 }
const LOGO = 184
/** The middle of each team's half, and the room of a name in it. */
const HALF = { at: 232, width: 370 }
const GAME = { size: 62, gap: 10 }

/** What the published games of a match say for its picture. `first` is the team whose score stands first. */
export function matchStory(
  games: readonly PublishedGame[],
  first: string | null | undefined,
  honour: string,
): MatchStory {
  const played = [...games].sort((a, b) => a.content.number - b.content.number)
  const mvp = mvpOf(played[0]?.series.mvpPlayerId, ...played.map(({ players }) => players))
  return {
    won: played.map(({ content: { winner, sides } }) => {
      const team = winner && sides.find(({ side }) => side === winner)?.teamId
      return team ? (team === first ? 0 : 1) : null
    }),
    mvp: mvp && { honour, name: mvp.name },
  }
}

const named = ({ name, short, logoDarkUrl }: MatchCard["sides"][number]) => ({ name, shortName: short, logoDarkUrl })

export async function drawMatch(
  card: MatchCard,
  story: MatchStory | null,
  { picture, owl, locale }: CardTools,
): Promise<Buffer> {
  const say = localeText(locale)
  const [art, ...logos] = await Promise.all(
    [card.coverUrl, ...card.sides.map(darkLogo)].map((url) => readPicture(picture, url)),
  )
  const { canvas, context } = openStage()
  if (art) drawCover(context, art)
  const head = card.round ?? card.tournament
  write(context, head, WIDTH / 2, AT.round, { size: 52, weight: 700, align: "center", width: WIDTH - EDGE * 2 })
  if (card.round)
    write(context, card.tournament, WIDTH / 2, AT.tournament, {
      size: 32,
      align: "center",
      color: STREAM_SOFT,
      width: WIDTH - EDGE * 2,
    })

  const down = story ? 0 : LOWER
  const decided = card.sides.some(({ won }) => won)
  card.sides.forEach((side, at) => {
    const x = at ? WIDTH - HALF.at : HALF.at
    context.globalAlpha = decided && !side.won ? 0.62 : 1
    drawTeamLogo(context, logos[at] ?? null, named(side), x - LOGO / 2, AT.logos + down, LOGO)
    context.globalAlpha = 1
    write(context, side.name, x, AT.names + down, {
      size: 40,
      weight: 700,
      align: "center",
      color: decided && !side.won ? STREAM_SOFT : STREAM_INK,
      width: HALF.width,
      least: 24,
    })
  })
  drawMiddle(context, card, AT.logos + down + LOGO / 2, say)
  if (story) drawStory(context, story, card, logos)
  // The day of a match to come stands large between the teams.
  const day = card.sides.some(({ score }) => score != null) && card.day
  drawFoot(context, [`BO${card.bestOf}`, day].filter(Boolean).join(", "), owl)
  return closeStage(canvas)
}

/** The key art of the tournament behind everything, dark enough for the words on it. */
function drawCover(context: SKRSContext2D, art: Image) {
  cover(context, art, 0, 0, WIDTH, HEIGHT)
  const shade = context.createLinearGradient(0, 0, 0, HEIGHT)
  for (const [at, share] of [
    [0, 80],
    [0.5, 72],
    [1, 92],
  ] as const)
    shade.addColorStop(at, `rgb(16 16 18 / ${share}%)`)
  context.fillStyle = shade
  context.fillRect(0, 0, WIDTH, HEIGHT)
}

/** The score, or the hour of a match to come with its zone; its day where no hour is known. */
function drawMiddle(context: SKRSContext2D, { sides, day, hour, zone }: MatchCard, middle: number, say: LocaleText) {
  const [a, b] = sides.map(({ score }) => score)
  if (a != null && b != null) {
    const size = 150
    ;[a, b].forEach((score, at) =>
      write(context, String(score), WIDTH / 2 + (at ? 46 : -46), middle + size * 0.36, {
        size,
        weight: 700,
        align: at ? "left" : "right",
        color: sides[at]!.lost ? STREAM_SOFT : STREAM_INK,
      }),
    )
    write(context, "–", WIDTH / 2, middle + 38, { size: 84, align: "center", color: STREAM_SOFT })
    return
  }
  const first = hour ?? day ?? say("gặp", "vs")
  const then = hour ? [day, zone && `(${zone})`].filter(Boolean).join(" ") : null
  write(context, first, WIDTH / 2, middle + (then ? 12 : 30), {
    size: hour ? 110 : 64,
    weight: 700,
    align: "center",
    width: WIDTH - HALF.at * 2 - LOGO - 40,
    least: 40,
  })
  if (then) write(context, then, WIDTH / 2, middle + 68, { size: 34, align: "center", color: STREAM_SOFT })
}

/** Each game with the logo of who won it, then the best player of the match. */
function drawStory(context: SKRSContext2D, { won, mvp }: MatchStory, card: MatchCard, logos: (Image | null)[]) {
  const cell = GAME.size * 1.75
  const games = won.length * cell + Math.max(0, won.length - 1) * GAME.gap
  context.font = font(700, 34)
  const told = mvp ? context.measureText(`${mvp.honour}  ${mvp.name}`).width : 0
  const apart = games && told ? 44 : 0
  let x = (WIDTH - games - apart - told) / 2
  won.forEach((side, at) => {
    context.beginPath()
    context.roundRect(x, AT.games, cell, GAME.size, 14)
    context.fillStyle = PANEL
    context.fill()
    context.lineWidth = 2
    context.strokeStyle = LINE
    context.stroke()
    const middle = AT.games + GAME.size / 2
    write(context, String(at + 1), x + 26, middle + 10, { size: 28, weight: 700, align: "center", color: STREAM_SOFT })
    if (side != null)
      drawTeamLogo(context, logos[side] ?? null, named(card.sides[side]!), x + cell - 58, middle - 23, 46)
    x += cell + GAME.gap
  })
  if (!mvp) return
  x += apart - (games ? GAME.gap : 0)
  const baseline = AT.games + GAME.size / 2 + 12
  const honour = write(context, mvp.honour, x, baseline, { size: 34, color: STREAM_SOFT })
  write(context, mvp.name, x + honour + 14, baseline, { size: 34, weight: 700 })
}
