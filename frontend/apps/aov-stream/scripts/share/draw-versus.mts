/**
 * Draws what two teams did against each other: one teamfight, or a whole game. Blue stands at the left, as in the
 * room and on the map. A fight shows the lives each team took, not who fell: the record does not say that.
 */
import type { Image, SKRSContext2D } from "@napi-rs/canvas"
import { OBJECTIVE_GLYPHS, type MapObjective } from "@aov/ui/lib/battle-map"
import { localeText, type LocaleText } from "@aov/ui/lib/locale-text"
import { circle, font, tile } from "../../../aov-wiki/scripts/share/canvas.mts"
import { STREAM_INK, STREAM_SOFT } from "../../../aov-wiki/scripts/share/brand.mts"
import { killsOf, placeName, whereWords, type SharedGame } from "../../src/lib/seo/moment-meta.ts"
import { clock, findReference, orderedParticipants } from "../../src/lib/tournament-model.ts"
import type { Score, WatchFight, WatchTeam } from "../../src/lib/watch-types.ts"
import { KIND_NAMES, shortName } from "../../src/lib/watch-words.ts"
import {
  closeStage,
  darkLogo,
  drawFoot,
  drawTeamLogo,
  EDGE,
  openStage,
  readPicture,
  sideColor,
  WIDTH,
  write,
  type CardTools,
} from "./stage.mts"

/** The game's icon of each objective, as the battlefield map has it; none while the map cannot be read. */
export type ObjectiveIcons = Partial<Record<MapObjective, string>>

/** Where each row stands. */
const AT = { head: 92, teams: 134, unit: 300, bar: 322, heroes: 352, names: 480, taken: 526 }
const LOGO = 132
/** The five heroes of a team, in one row. */
const HERO = { size: 100, gap: 9, corner: 14 }
const SQUAD = HERO.size * 5 + HERO.gap * 4
const BAR = 8
/** The room in the middle for the lives or the kills. */
const MIDDLE = 300
const ICON = 40

/** What a card of two teams says over them and between them. */
type Versus = {
  title: string
  /** Beside the title, softer. */
  more: string | null
  /** At the other end of its line. */
  aside: string | null
  score: Score | null
  /** The one that stands out: the winner, or the team a fight left ahead. */
  ahead: WatchTeam | null
  /** What the score counts, under it: a bare 3–1 would read as the result of the match. */
  unit: string
  /** Said between the teams where nobody counted. */
  instead: string
  taken: WatchFight["taken"]
}

const isIcon = (kind: string): kind is MapObjective => kind in OBJECTIVE_GLYPHS

export function drawFight(shared: SharedGame, fight: WatchFight, tools: CardTools, icons: ObjectiveIcons) {
  const say = localeText(tools.locale)
  const { lives, team, trade } = fight
  return drawVersus(shared, tools, icons, {
    title: say(`Giao tranh ${clock(fight.from)}`, `Fight at ${clock(fight.from)}`),
    more: placeName(fight, say),
    aside: say(`Ván ${shared.chapter.number}`, `Game ${shared.chapter.number}`),
    score: trade ? null : lives,
    ahead: team,
    unit: say("mạng hạ gục", "kills"),
    instead: trade
      ? say("Không ai chết", "Nobody died")
      : team
        ? say(`${shortName(shared, team)} có lợi`, `${shortName(shared, team)} ahead`)
        : say("Cân nhau", "Even"),
    taken: fight.taken,
  })
}

export function drawGame(shared: SharedGame, tools: CardTools) {
  const say = localeText(tools.locale)
  const { number, winner, game } = shared.chapter
  const length = game.content.durationSeconds
  const won = winner && shortName(shared, winner)
  return drawVersus(
    shared,
    tools,
    {},
    {
      title: won
        ? say(`Ván ${number}: ${won} thắng`, `Game ${number}: ${won} won`)
        : say(`Ván ${number}`, `Game ${number}`),
      more: null,
      aside: length ? clock(length) : null,
      score: killsOf(shared),
      ahead: winner,
      unit: say("mạng hạ gục", "kills"),
      instead: say("gặp", "vs"),
      taken: [],
    },
  )
}

async function drawVersus(
  shared: SharedGame,
  { picture, owl, locale }: CardTools,
  icons: ObjectiveIcons,
  told: Versus,
) {
  const say = localeText(locale)
  const { game, chapter } = shared
  // The blue side at the left; a game whose sides nobody recorded keeps the order of the match.
  const order: [WatchTeam, WatchTeam] = chapter.sides.B === "BLUE" ? ["B", "A"] : ["A", "B"]
  const load = (url: string | null | undefined) => readPicture(picture, url)
  const squads = order.map((team) => {
    const side = game.content.sides.find((one) => one.side === chapter.sides[team])
    return orderedParticipants(side?.participants ?? []).map((seat) => ({
      name: (seat.playerId && game.players[seat.playerId]?.nickname) || "",
      icon: findReference(game.catalog, "heroes", seat.hero)?.iconUrl,
    }))
  })
  const kinds = [...new Set(told.taken.map(({ kind }) => kind))].filter(isIcon)
  const [logos, faces, signs] = await Promise.all([
    Promise.all(order.map((team) => load(darkLogo(shared.teams[team])))),
    Promise.all(squads.map((squad) => Promise.all(squad.map(({ icon }) => load(icon))))),
    Promise.all(kinds.map(async (kind) => [kind, await load(icons[kind])] as const)),
  ])
  const signOf = new Map<string, Image | null>(signs)

  const { canvas, context } = openStage()
  drawTitle(context, told)
  drawScore(context, told, order)
  drawBar(context, told.score, order, chapter.sides)
  order.forEach((team, at) => {
    const right = at === 1
    drawTeam(context, shared, team, logos[at] ?? null, right, told.ahead)
    const start = right ? WIDTH - EDGE - SQUAD : EDGE
    squads[at]!.forEach(({ name }, seat) => {
      const x = start + seat * (HERO.size + HERO.gap)
      tile(context, faces[at]![seat] ?? null, x, AT.heroes, HERO.size, HERO.corner)
      if (name)
        write(context, name, x + HERO.size / 2, AT.names, {
          size: 20,
          align: "center",
          color: STREAM_SOFT,
          width: HERO.size + HERO.gap - 5,
          least: 13,
        })
    })
    drawTaken(
      context,
      told.taken.filter((item) => item.team === team),
      signOf,
      right,
      say,
    )
  })
  drawFoot(context, whereWords(game, locale), owl)
  return closeStage(canvas)
}

function drawTitle(context: SKRSContext2D, { title, more, aside }: Versus) {
  const end = aside ? write(context, aside, WIDTH - EDGE, AT.head, { size: 44, color: STREAM_SOFT, align: "right" }) : 0
  const room = WIDTH - EDGE * 2 - end - 40
  const own = write(context, title, EDGE, AT.head, { size: 56, weight: 700, width: room })
  if (more)
    write(context, more, EDGE + own + 24, AT.head, { size: 40, color: STREAM_SOFT, width: room - own - 24, least: 26 })
}

/** A team's logo at the outer edge with its short name beside it. */
function drawTeam(
  context: SKRSContext2D,
  shared: SharedGame,
  team: WatchTeam,
  logo: Image | null,
  right: boolean,
  ahead: WatchTeam | null,
) {
  const x = right ? WIDTH - EDGE - LOGO : EDGE
  drawTeamLogo(context, logo, shared.teams[team], x, AT.teams, LOGO)
  write(context, shortName(shared, team), right ? x - 26 : x + LOGO + 26, AT.teams + LOGO / 2 + 24, {
    size: 68,
    weight: 700,
    align: right ? "right" : "left",
    color: ahead && ahead !== team ? STREAM_SOFT : STREAM_INK,
    width: (WIDTH - MIDDLE) / 2 - EDGE - LOGO - 40,
    least: 30,
  })
}

/** The lives or the kills, face to face, the team ahead brighter. */
function drawScore(context: SKRSContext2D, { score, ahead, unit, instead }: Versus, order: [WatchTeam, WatchTeam]) {
  const baseline = AT.teams + LOGO / 2 - (score ? 8 : 0)
  if (!score)
    return write(context, instead, WIDTH / 2, baseline + 16, {
      size: 46,
      weight: 700,
      align: "center",
      color: STREAM_SOFT,
      width: MIDDLE - 30,
      least: 28,
    })
  const wide = Math.max(...order.map((team) => String(score[team]).length)) > 1
  const size = wide ? 104 : 148
  const apart = size * 0.3
  order.forEach((team, at) =>
    write(context, String(score[team]), WIDTH / 2 + (at ? apart : -apart), baseline + size * 0.36, {
      size,
      weight: 700,
      align: at ? "left" : "right",
      color: ahead && ahead !== team ? STREAM_SOFT : STREAM_INK,
    }),
  )
  write(context, unit, WIDTH / 2, AT.unit, { size: 27, align: "center", color: STREAM_SOFT })
  write(context, "–", WIDTH / 2, baseline + size * 0.3, { size: size * 0.56, align: "center", color: STREAM_SOFT })
}

/** One line in the colours of both sides, parted as the lives were; in the middle where nothing was counted. */
function drawBar(
  context: SKRSContext2D,
  score: Score | null,
  [left, right]: [WatchTeam, WatchTeam],
  sides: SharedGame["chapter"]["sides"],
) {
  const whole = WIDTH - EDGE * 2
  const sum = score ? score[left] + score[right] : 0
  const gap = 8
  const first = sum ? Math.round(((whole - gap) * score![left]) / sum) : (whole - gap) / 2
  const part = (x: number, width: number, team: WatchTeam) => {
    if (width <= 0) return
    context.beginPath()
    context.roundRect(x, AT.bar, width, BAR, BAR / 2)
    context.fillStyle = sideColor(sides[team])
    context.fill()
  }
  if (sum && (!score![left] || !score![right])) return part(EDGE, whole, score![left] ? left : right)
  part(EDGE, first, left)
  part(EDGE + first + gap, whole - first - gap, right)
}

/** What a team took while the fight lasted, under its heroes: the game's icon of each, its name and how many. */
function drawTaken(
  context: SKRSContext2D,
  taken: WatchFight["taken"],
  signs: ReadonlyMap<string, Image | null>,
  right: boolean,
  say: LocaleText,
) {
  const shown = taken.filter(({ kind }) => isIcon(kind))
  const words = shown.map(({ kind, count }) => `${say(...KIND_NAMES[kind])}${count > 1 ? ` ×${count}` : ""}`)
  context.font = font(600, 26)
  const widths = shown.map(({ kind }, at) => context.measureText(words[at]!).width + (signs.get(kind) ? ICON + 10 : 0))
  const between = 26
  const whole = widths.reduce((sum, width) => sum + width, 0) + between * Math.max(0, shown.length - 1)
  let x = right ? WIDTH - EDGE - whole : EDGE
  shown.forEach(({ kind }, at) => {
    const sign = signs.get(kind)
    if (sign) circle(context, sign, x, AT.taken - 30, ICON)
    write(context, words[at]!, x + (sign ? ICON + 10 : 0), AT.taken, { size: 26 })
    x += widths[at]! + between
  })
}
