import type { GameSide, PublishedGame } from "@aov/community-contracts"
import { cardStamp } from "@aov/ui/lib/card-stamp"
import { fightPlace } from "@aov/ui/lib/fight-places"
import { localeText, type LocaleText } from "@aov/ui/lib/locale-text"
import { shownBuild } from "../build-view.ts"
import { buildLine } from "../build-words.ts"
import { USUAL_LOOK, type PlayerLook } from "../player-look.ts"
import { fightNear, findSeat, seatKey, type GameSeat } from "../shared-moment.ts"
import { STREAM_SITE_NAME, type StreamPageMeta } from "../stream-head.ts"
import { clock, referenceName, seriesRound, UNKNOWN_REFERENCE } from "../tournament-model.ts"
import { gameTeams } from "../watch-match.ts"
import { watchHref, watchQuery, type WatchAddress } from "../watch-routes.ts"
import { storyOf } from "../watch-story.ts"
import type { Chapter, WatchFight, WatchMatch, WatchTeam } from "../watch-types.ts"
import { fightOutcome, fightTook, shortName, type Grown } from "../watch-words.ts"

/*
 * What a link into a game says of itself: one game, one player's build in it, or one teamfight. The share panel of the
 * app shows these words and the share service writes them into the page a chat app reads, so the preview a reader sees
 * before sending is the one that arrives (ADR-104).
 */

/** What of a game a link leads to: the whole of it, one player, or one teamfight. */
export type GameMoment =
  | { kind: "GAME"; at: number | null }
  | ({ kind: "PLAYER"; look: PlayerLook } & GameSeat)
  | { kind: "FIGHT"; fight: WatchFight }

/** A game as its preview tells it: its teams in the order of the series, and what the address names of it. */
export type SharedGame = {
  game: PublishedGame
  chapter: Chapter
  teams: WatchMatch["teams"]
  moment: GameMoment
}

/** A game with what an address names of it. A player or a fight the game does not have leaves the game alone. */
export function sharedGame(game: PublishedGame, address: Partial<WatchAddress>, locale: string): SharedGame {
  const chapter = storyOf([game]).chapters[0]!
  const teams = gameTeams(game, locale)
  const seat = findSeat(game, address.player)
  const fight = fightNear(chapter.fights, address.fight)
  const moment: GameMoment = seat
    ? { kind: "PLAYER", look: address.look ?? USUAL_LOOK, ...seat }
    : fight
      ? { kind: "FIGHT", fight }
      : { kind: "GAME", at: address.at ?? null }
  return { game, chapter, teams, moment }
}

/** The address of what is shared, in the words of the link: a fight by the second it begins at today. */
export const momentAddress = ({ game, moment }: SharedGame): Partial<WatchAddress> => ({
  game: game.content.number,
  ...(moment.kind === "PLAYER" ? { player: seatKey(moment), look: moment.look } : {}),
  ...(moment.kind === "FIGHT" ? { fight: moment.fight.from } : {}),
  ...(moment.kind === "GAME" && moment.at != null ? { at: moment.at } : {}),
})

/** The name of the seat's player, once somebody has said who it was. */
export const seatPlayer = (game: PublishedGame, { seat }: GameSeat) =>
  (seat.playerId && game.players[seat.playerId]?.nickname) || null

/** The team of a side of the game, by its place in the series. */
export const teamOfSide = ({ chapter }: Pick<SharedGame, "chapter">, side: GameSide): WatchTeam =>
  chapter.sides.B === side.side ? "B" : "A"

/** Kills, deaths and assists as a broadcast writes them, 3/1/9; null while one of the three is not recorded. */
export function kdaWords({ seat }: GameSeat) {
  const { kills, deaths, assists } = seat.stats ?? {}
  return kills == null || deaths == null || assists == null ? null : `${kills}/${deaths}/${assists}`
}

/** The round and the tournament a game was played in, each where it is known. */
export const whereParts = ({ series, tournament }: PublishedGame, locale: string) =>
  [seriesRound(series, locale), tournament.name].filter((part): part is string => !!part)
export const whereWords = (game: PublishedGame, locale: string) => whereParts(game, locale).join(", ")

const facing = (shared: SharedGame, say: LocaleText) =>
  say(
    `${shortName(shared, "A")} gặp ${shortName(shared, "B")}`,
    `${shortName(shared, "A")} vs ${shortName(shared, "B")}`,
  )

/** Who won the game and after how long; null while neither is recorded. */
function resultWords(shared: SharedGame, say: LocaleText) {
  const { winner, game } = shared.chapter
  if (!winner) return null
  const length = game.content.durationSeconds
  const name = shortName(shared, winner)
  return length
    ? say(`${name} thắng ván này sau ${clock(length)}`, `${name} won this game in ${clock(length)}`)
    : say(`${name} thắng ván này`, `${name} won this game`)
}

const sentences = (...parts: (string | null | false | undefined)[]) =>
  parts
    .filter((part): part is string => !!part)
    .map((part) => (/[.!?]$/.test(part) ? part : `${part}.`))
    .join(" ")

function playerWords(shared: SharedGame, own: GameSeat, say: LocaleText) {
  const { game } = shared
  const { catalog } = game
  const hero = referenceName(catalog, "heroes", own.seat.hero, say(...UNKNOWN_REFERENCE))
  const team = shortName(shared, teamOfSide(shared, own.side))
  const player = seatPlayer(game, own)
  const number = game.content.number
  const score = kdaWords(own)
  const mvp = !!own.seat.playerId && own.seat.playerId === game.content.mvpPlayerId
  const title = player
    ? say(
        `Build ${hero} của ${player} (${team}), ván ${number} ${facing(shared, say)}`,
        `${player}'s ${hero} build (${team}), game ${number} of ${facing(shared, say)}`,
      )
    : say(
        `Build ${hero} của ${team}, ván ${number} ${facing(shared, say)}`,
        `${team}'s ${hero} build, game ${number} of ${facing(shared, say)}`,
      )
  return {
    title,
    said: sentences(
      resultWords(shared, say),
      score && `KDA ${score}${mvp ? say(", MVP ván", ", game MVP") : ""}`,
      buildLine(own.seat, catalog, shownBuild(own.seat, catalog, null), say),
    ),
  }
}

function momentWords(shared: SharedGame, fight: WatchFight, say: LocaleText, grown?: Grown) {
  const { number } = shared.game.content
  const { outcome, count } = fightOutcome(fight, shared, say)
  const { board } = fight
  const went = count ? `${outcome} ${count}` : outcome
  const place = placeName(fight, say)
  const where = place ? say(` ở ${place}`, ` at ${place}`) : ""
  const when = say(
    `Từ ${clock(fight.from)} đến ${clock(fight.to)}${where}`,
    `From ${clock(fight.from)} to ${clock(fight.to)}${where}`,
  )
  return {
    title: say(
      `Giao tranh ${clock(fight.from)}: ${went}, ván ${number} ${facing(shared, say)}`,
      `Fight at ${clock(fight.from)}: ${went}, game ${number} of ${facing(shared, say)}`,
    ),
    said: sentences(
      [when, ...fightTook(fight, shared, say, { grown })].join(", "),
      fight.trade && say("Không ai chết", "Nobody died"),
      board &&
        say(
          `Tỉ số mạng sau giao tranh ${shortName(shared, "A")} ${board.A}–${board.B} ${shortName(shared, "B")}`,
          `Kills after it ${shortName(shared, "A")} ${board.A}–${board.B} ${shortName(shared, "B")}`,
        ),
      resultWords(shared, say),
    ),
  }
}

/** Where in a game a link plays from, in words: its draft, or a second of it. */
const fromWords = (at: number, say: LocaleText) =>
  at < 0 ? say("từ lúc cấm chọn", "from the draft") : say(`từ ${clock(at)}`, `from ${clock(at)}`)

/** A fight this near the end of its game leaves the board as the game ended with it. */
const LAST_MINUTE = 60

/** The kills of both teams when the game ended, from its statistics or the board of a fight that ended it; else null. */
export function killsOf({ chapter, game }: SharedGame) {
  const of = (team: WatchTeam) => game.content.sides.find(({ side }) => side === chapter.sides[team])?.stats?.kills
  const [a, b] = [of("A"), of("B")]
  if (a != null && b != null) return { A: a, B: b }
  const last = chapter.fights.at(-1)
  const ended = game.content.durationSeconds
  return last && ended && last.to >= ended - LAST_MINUTE ? last.board : null
}

function gameWords(shared: SharedGame, at: number | null, say: LocaleText) {
  const { game, chapter } = shared
  const { number, durationSeconds, mvpPlayerId } = game.content
  const { winner } = chapter
  const loser: WatchTeam = winner === "A" ? "B" : "A"
  const after = durationSeconds ? say(` sau ${clock(durationSeconds)}`, ` in ${clock(durationSeconds)}`) : ""
  const title =
    at == null && winner
      ? say(
          `Ván ${number}: ${shortName(shared, winner)} thắng ${shortName(shared, loser)}${after}`,
          `Game ${number}: ${shortName(shared, winner)} beat ${shortName(shared, loser)}${after}`,
        )
      : say(
          `Ván ${number} ${facing(shared, say)}${at == null ? "" : `, ${fromWords(at, say)}`}`,
          `Game ${number} of ${facing(shared, say)}${at == null ? "" : `, ${fromWords(at, say)}`}`,
        )
  const kills = killsOf(shared)
  const mvp = mvpPlayerId ? game.players[mvpPlayerId]?.nickname : null
  return {
    title,
    said: sentences(
      at != null && resultWords(shared, say),
      kills &&
        say(
          `Mạng hạ gục ${shortName(shared, "A")} ${kills.A}–${kills.B} ${shortName(shared, "B")}`,
          `Kills ${shortName(shared, "A")} ${kills.A}–${kills.B} ${shortName(shared, "B")}`,
        ),
      mvp && say(`MVP ván ${mvp}`, `Game MVP ${mvp}`),
      say("Đội hình, cấm chọn, trang bị và giao tranh của ván", "Lineups, draft, items and fights of the game"),
    ),
  }
}

/** Where the pictures of games are drawn: `/share/game/vi/{series}/3.jpg?player=…&v=…`. */
export const GAME_CARD_PATH = "/share/game"
/** The drawing of these pictures; a new one renews the picture of every link. */
const GAME_CARD_LOOK = 1

/** The stamp of a game's picture: the game as it is published, and the drawing. */
export const gameCardStamp = (game: PublishedGame) =>
  cardStamp([game.id, game.publishedAt, GAME_CARD_LOOK, STREAM_SITE_NAME])

/**
 * The picture of what a link names, for `vi` or `en`. A second of the game changes the words, not the picture. `tall` is
 * the upright picture of a player's build, which is saved and never the preview of a link.
 */
export function gameCardPath(shared: SharedGame, prefix: string, tall = false) {
  const { content } = shared.game
  const query = new URLSearchParams(watchQuery({ ...momentAddress(shared), at: null }))
  query.delete("game")
  if (tall) query.set("tall", "1")
  query.set("v", gameCardStamp(shared.game))
  return `${GAME_CARD_PATH}/${prefix}/${encodeURIComponent(content.seriesId)}/${content.number}.jpg?${query}`
}

/**
 * What a link into a game says of itself. `path` is the page of its match, which search engines keep for every link into
 * it; the address of the link itself is the one a preview names. `grown` names Caesar and the dragon by their later form,
 * where the map of the game says when they grow.
 */
export function momentMeta(
  shared: SharedGame,
  { locale, path, grown }: { locale: string; path?: string; grown?: Grown },
): StreamPageMeta {
  const say = localeText(locale)
  const { game, moment } = shared
  const { title, said } =
    moment.kind === "PLAYER"
      ? playerWords(shared, moment, say)
      : moment.kind === "FIGHT"
        ? momentWords(shared, moment.fight, say, grown)
        : gameWords(shared, moment.at, say)
  const address = watchHref(game.content.seriesId, momentAddress(shared))
  return {
    title,
    heading: title,
    description: `${whereWords(game, locale)}: ${said}`,
    path: path ?? watchHref(game.content.seriesId),
    sharedPath: address,
    image: {
      url: gameCardPath(shared, locale.startsWith("en") ? "en" : "vi"),
      wide: true,
      width: 1200,
      height: 630,
      alt: title,
    },
  }
}

/** Where a fight happened, in the reader's language; null where nobody said. */
export function placeName(fight: WatchFight, say: LocaleText) {
  const place = fightPlace(fight.place)
  return place ? say(place.name, place.en) : fight.place
}
