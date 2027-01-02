/**
 * Stream's part of the service behind link previews (ADR-104). It answers two kinds of addresses, and nothing of it is
 * needed to watch a match:
 *
 * - a match or a game with what its query names of it (`?game=3&player=…`, `&fight=…`, `&at=…`): the page Caddy would
 *   serve, its head describing that game, player or teamfight in the words of the app's share panel;
 * - the pictures those heads and the pages of matches name: `/share/game/<language>/<series>/<number>.jpg` with the
 *   same query (`tall=1` for the upright picture of a player's build, which the app offers to save), and `/share/match/<language>/<competition>/<match>.jpg`.
 */
import { end, sendCard, type Answer, type Card, type CardStore } from "../../../aov-wiki/scripts/share/card-store.mts"
import { pageFile } from "../../../aov-wiki/scripts/share/page-file.mts"
import type { CompetitionView, PublishedGame } from "@aov/community-contracts"
import { seriesHonour } from "../../src/lib/champion-model.ts"
import { competitionMatches, competitionMatchHref, findSeriesMatch, matchSeriesId } from "../../src/lib/match-model.ts"
import { matchSides } from "../../src/lib/match-schedule.ts"
import { matchCard, matchCardStamp, MATCH_CARD_PATH } from "../../src/lib/seo/match-card.ts"
import {
  GAME_CARD_PATH,
  gameCardPath,
  gameCardStamp,
  momentMeta,
  sharedGame,
  type SharedGame,
} from "../../src/lib/seo/moment-meta.ts"
import { streamBasePath } from "../../src/lib/seo/site-url.ts"
import { describeStreamPage, STATIC_LOCALE } from "../../src/lib/seo/static-pages.ts"
import { readWatch, type WatchAddress } from "../../src/lib/watch-routes.ts"
import { drawMatch, matchStory } from "./draw-match.mts"
import { drawPlayer, type HeroArtReader, type SkinArtReader } from "./draw-player.mts"
import { drawFight, drawGame } from "./draw-versus.mts"
import { readOwl } from "./stage.mts"
import { streamReads } from "./stream-reads.mts"

export interface StreamLinkOptions {
  /** The folder Caddy serves Stream from, read for the page a link opens. */
  siteDir: string
  /** Stream's public address with its base path (parseStreamUrl). */
  siteUrl: string
  communityApi: string
  wikiApi: string
  cards: CardStore
  /** The wide artwork of the hero with an id, null for a hero without one. */
  heroArtOf: HeroArtReader
  /** What a skin of the Wiki looks like, null for one that is not of that hero. */
  skinArtOf: SkinArtReader
}

const LOCALES: Record<string, string> = { vi: "vi-VN", en: "en-US" }
/** An id or a match's key, which goes into an address of the API. */
const isName = (value: string) => /^[\w:.~-]{1,120}$/.test(value) && !/^\.+$/.test(value)

/** The names an address holds where `pattern` has a group, or null for another address. */
function namesIn(pathname: string, pattern: RegExp) {
  const names = pathname.match(pattern)?.slice(1).map(decodeURIComponent)
  return names?.every(isName) ? names : null
}

/** What answers each of Stream's addresses; null for an address that is none of them. */
export function streamLinks({
  siteDir,
  siteUrl,
  communityApi,
  wikiApi,
  cards,
  heroArtOf,
  skinArtOf,
}: StreamLinkOptions): (url: URL) => Answer | null {
  const reads = streamReads(communityApi, wikiApi)
  const base = streamBasePath(siteUrl)

  function gameCard(shared: SharedGame, locale: string, prefix: string, tall = false): Promise<Card> | null {
    return cards(gameCardPath(shared, prefix, tall), async (picture, lacking) => {
      const tools = { picture, owl: await readOwl(), locale }
      const { moment } = shared
      const without = () => {
        lacking()
        return null
      }
      if (moment.kind === "PLAYER")
        return drawPlayer(shared, moment, tools, (id) => heroArtOf(id).catch(without), {
          skinArtOf: (key, hero) => skinArtOf(key, hero).catch(without),
          tall,
        })
      if (moment.kind !== "FIGHT") return drawGame(shared, tools)
      const { grown, whole } = await reads.objectives()
      if (!whole) lacking()
      return drawFight(shared, moment.fight, tools, grown)
    })
  }

  const answerGameCard =
    (prefix: string, seriesId: string, number: string, query: URLSearchParams): Answer =>
    async (response) => {
      const locale = LOCALES[prefix]
      const stamp = query.get("v")
      const find = async (atMost?: number) =>
        (await reads.games(seriesId, atMost))?.find(({ content }) => String(content.number) === number)
      let game = locale ? await find() : undefined
      // A page that names another picture was written from a newer answer than the one at hand.
      if (locale && stamp && (!game || stamp !== gameCardStamp(game))) game = await find(reads.again)
      if (!locale || !game) return end(response, 404)
      query.set("game", number)
      const shared = sharedGame(game, { ...readWatch(query.toString()), at: null }, locale)
      const tall = shared.moment.kind === "PLAYER" && query.get("tall") === "1"
      const card = await gameCard(shared, locale, prefix, tall)
      sendCard(response, card, stamp === null ? "moment" : stamp === gameCardStamp(game))
    }

  const entryOf = (competition: CompetitionView | null, key: string) =>
    competition && competitionMatches([competition]).find(({ match }) => match.key === key)

  const answerMatchCard =
    (prefix: string, competitionId: string, key: string, stamp: string | null): Answer =>
    async (response) => {
      const locale = LOCALES[prefix]
      let entry = locale ? entryOf(await reads.competition(competitionId), key) : null
      if (locale && stamp && (!entry || stamp !== matchCardStamp(matchCard(entry, locale))))
        entry = entryOf(await reads.competition(competitionId, reads.again), key)
      if (!locale || !entry) return end(response, 404)
      const facts = matchCard(entry, locale)
      const sides = matchSides(entry, locale)
      const played = sides.reduce((sum, { score }) => sum + (score ?? 0), 0)
      const seriesId = matchSeriesId(entry)
      // The score is known before its games are published; until then the picture goes without them, for a moment.
      const games = played && seriesId ? await reads.games(seriesId).catch(() => null) : []
      const story = games?.length ? matchStory(games, sides[0].teamId, seriesHonour(entry)) : null
      const drawn = `${MATCH_CARD_PATH} ${locale} ${JSON.stringify([facts, story])}`
      const card = await cards(drawn, async (picture) =>
        drawMatch(facts, story, { picture, owl: await readOwl(), locale }),
      )
      const whole = (games?.length ?? 0) >= played
      sendCard(response, card, stamp !== null && stamp !== matchCardStamp(facts) ? false : whole || "moment")
    }

  /** The page of a game's match, which search engines keep for every link into it. */
  async function matchPath(game: PublishedGame) {
    const { seriesId } = game.content
    const competition = await reads.competition(game.series.tournamentId).catch(() => null)
    const entry = competition && findSeriesMatch(competition, seriesId)
    return entry ? competitionMatchHref(competition.id, entry.match.key) : undefined
  }

  /** The page with its head describing what the address names; as it is where that cannot be read. */
  const answerPage =
    (pathname: string, address: Partial<WatchAddress>, find: () => Promise<PublishedGame | null | undefined>): Answer =>
    async (response) => {
      let html = await pageFile(siteDir, pathname)
      try {
        const game = await find()
        if (game) {
          const shared = sharedGame(game, address, STATIC_LOCALE)
          // Drawn already when the app asks for the picture right after the page.
          gameCard(shared, STATIC_LOCALE, "vi")?.catch(() => {})
          const [path, { grown }] = await Promise.all([matchPath(game), reads.objectives()])
          html = describeStreamPage(html, momentMeta(shared, { locale: STATIC_LOCALE, path, grown }), siteUrl)
        }
      } catch (error) {
        console.error("A link into a game could not be described:", error)
      }
      end(response, 200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" }, html)
    }

  const gameOfSeries = async (seriesId: string | undefined, number: number | null) =>
    seriesId ? (await reads.games(seriesId))?.find(({ content }) => content.number === number) : null

  function pageOf(pathname: string, search: string): Answer | null {
    const address = readWatch(search)
    const [gameId] = namesIn(pathname, /^\/games\/([^/]+)\/?$/) ?? []
    if (gameId) return answerPage(pathname, address ?? {}, () => reads.game(gameId))
    if (address?.game == null) return null
    const [seriesId] = namesIn(pathname, /^\/matches\/([^/]+)\/?$/) ?? []
    if (seriesId) return answerPage(pathname, address, () => gameOfSeries(seriesId, address.game))
    const [competitionId, key] = namesIn(pathname, /^\/competitions\/([^/]+)\/matches\/([^/]+)\/?$/) ?? []
    if (!competitionId || !key) return null
    return answerPage(pathname, address, async () => {
      const entry = entryOf(await reads.competition(competitionId), key)
      return gameOfSeries(entry ? matchSeriesId(entry) : undefined, address.game)
    })
  }

  return ({ pathname, search, searchParams }) => {
    if (pathname.startsWith(`${GAME_CARD_PATH}/`)) {
      const named = namesIn(pathname.slice(GAME_CARD_PATH.length), /^\/([^/]+)\/([^/]+)\/(\d{1,2})\.jpg$/)
      return named ? answerGameCard(named[0]!, named[1]!, named[2]!, searchParams) : (response) => end(response, 404)
    }
    if (pathname.startsWith(`${MATCH_CARD_PATH}/`)) {
      const named = namesIn(pathname.slice(MATCH_CARD_PATH.length), /^\/([^/]+)\/([^/]+)\/([^/]+)\.jpg$/)
      return named
        ? answerMatchCard(named[0]!, named[1]!, named[2]!, searchParams.get("v"))
        : (response) => end(response, 404)
    }
    return pathname.startsWith(base) ? pageOf(pathname.slice(base.length - 1), search) : null
  }
}
