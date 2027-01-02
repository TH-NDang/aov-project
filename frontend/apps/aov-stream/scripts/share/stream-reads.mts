/** What the share service reads for Stream's links: the games of a match, its competition, and the battlefield map. */
import type { CompetitionView, PublishedGame } from "@aov/community-contracts"
import type { MapContent } from "@aov/ui/lib/battle-map"
import { Recent } from "../../../aov-wiki/scripts/share/recent.mts"
import { competitionPlayerNames, gamePlayerNames, gamesPlayerNames } from "../../src/lib/player-names.ts"
import { STATIC_LOCALE } from "../../src/lib/seo/static-pages.ts"
import { grownOn, TOURNAMENT_MODE } from "../../src/lib/tournament-map.ts"
import type { Grown } from "../../src/lib/watch-words.ts"
import { apiReader, NotPublic } from "../public-api.mts"

/** A preview is asked for by an app that waits a few seconds at most, so a failing read is not tried for long. */
const WAITS = { retryDelayMs: 200, timeoutMs: 6_000 }
/** A match is corrected and its games are published while people share it, so an answer is kept for a moment only. */
const FRESH_MS = 30_000
/** An answer older than this is read again for a page that is newer than it. */
const AGAIN_MS = 3_000
/** The map changes only when an editor publishes it. */
const MAP_FRESH_MS = 60 * 60_000
/** Matches and competitions kept. The games of one match are about 500 KB as the API writes them. */
const KEPT = { games: 12, competitions: 8 }

/** Reads an entry again once it is older than `atMost`, and keeps the last answer when that fails; null is not public. */
function kept<T>(limit: number, freshMs: number, read: (key: string) => Promise<T>) {
  const known = new Recent<{ value: Promise<T | null>; at: number }>(limit)
  return (key: string, atMost = freshMs): Promise<T | null> => {
    const held = known.get(key)
    if (held && Date.now() - held.at <= atMost) return held.value
    const value = read(key).catch((error: unknown) => {
      if (error instanceof NotPublic) return null
      if (held) known.set(key, held)
      else known.delete(key)
      if (held) return held.value
      throw error
    })
    known.set(key, { value, at: Date.now() })
    return value
  }
}

export function streamReads(communityApi: string, wikiApi: string) {
  const community = apiReader(communityApi, WAITS)
  const wiki = apiReader(wikiApi, { ...WAITS, service: "wiki" })
  const address = (id: string) => encodeURIComponent(id)
  const games = kept(KEPT.games, FRESH_MS, async (seriesId) =>
    gamesPlayerNames((await community<{ items: PublishedGame[] }>("/games", { seriesId })).items),
  )
  const game = kept(KEPT.games, FRESH_MS, async (id) =>
    gamePlayerNames(await community<PublishedGame>(`/games/${address(id)}`)),
  )
  const competition = kept(KEPT.competitions, FRESH_MS, async (id) =>
    competitionPlayerNames(await community<CompetitionView>(`/competitions/${address(id)}`)),
  )
  const map = kept(1, MAP_FRESH_MS, async (mode): Promise<Grown> => {
    const { content } = await wiki<{ content: MapContent }>(`/game-modes/${address(mode)}/map`, {
      locale: STATIC_LOCALE,
    })
    return grownOn(content)
  })
  return {
    games,
    game,
    competition,
    /** When the monsters of the map grow; without the map, when they usually do. */
    objectives: async (): Promise<{ grown: Grown; whole: boolean }> => {
      const grown = await map(TOURNAMENT_MODE).catch(() => null)
      return { grown: grown ?? grownOn(null), whole: !!grown }
    },
    /** Read again for a page that names a newer picture than the answer at hand gives. */
    again: AGAIN_MS,
  }
}
