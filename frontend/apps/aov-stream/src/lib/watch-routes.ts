import { gameToVideo } from "@aov/ui/lib/game-video"
import { fightAt } from "./fight-story.ts"
import { LOOK_KEYS, readLook, writeLook, type PlayerLook } from "./player-look.ts"
import { fightNear } from "./shared-moment.ts"
import { startOf } from "./watch-follow.ts"
import type { WatchView } from "./watch-store.ts"
import { timed, type WatchLength, type WatchMatch, type WatchTarget } from "./watch-types.ts"

/** A place an address names: a game, a second of that game (negative in its draft), or a second of its video. */
export type WatchPlace = { game: number | null; at: number | null; second: number | null }
/**
 * What an address of a match names: a place of it, and of its game one player (`seatKey`) or one teamfight, by the
 * second of the game it begins at. A fight is a place by itself, so it stands without another. `look` is how the picture
 * of the player's build is made up, where that is not as usual.
 */
export type WatchAddress = WatchPlace & { player?: string; look?: PlayerLook; fight?: number }

/** The parts of an address a page takes away once it has gone where they lead. */
export const WATCH_KEYS = ["game", "player", "fight", "at", "second", ...LOOK_KEYS] as const

/** The query of an address, without its "?". A player or a fight is one of a game, so without a game neither stands. */
export function watchQuery({ game, at, second, player, look, fight }: Partial<WatchAddress>): string {
  const query = new URLSearchParams()
  if (game != null) query.set("game", String(game))
  if (game != null && player) {
    query.set("player", player)
    if (look) writeLook(query, look)
  }
  if (game != null && fight != null) query.set("fight", String(Math.round(fight)))
  else if (at != null) query.set("at", String(Math.round(at)))
  else if (second != null) query.set("second", String(Math.max(0, Math.floor(second))))
  return query.toString()
}

/** The address of a match that plays from a game, a second of it, a teamfight of it, or a second of its video. */
export function watchHref(seriesId: string, address: Partial<WatchAddress> = {}): string {
  const search = watchQuery(address)
  return `/matches/${encodeURIComponent(seriesId)}${search && `?${search}`}`
}

/** The page of a game with what an address names of it, for a game no video shows. */
export function gameHref(id: string, address: WatchAddress): string {
  return `/games/${encodeURIComponent(id)}?${watchQuery(address)}`
}

/** What a link to a game's page says that came from its match: the room cannot show what it names, so it stays. */
export const TO_STAY = { stay: true }

/** Reads what `watchHref` wrote; null for an address that names nothing that can be read. */
export function readWatch(search: string): WatchAddress | null {
  const query = new URLSearchParams(search)
  const number = (name: string, pattern: RegExp) => {
    const value = query.get(name) ?? ""
    return pattern.test(value) ? Number(value) : null
  }
  const game = number("game", /^[1-9]\d?$/)
  const player = query.get("player") ?? ""
  const fight = game == null ? null : number("fight", /^\d{1,5}$/)
  const at = game == null || fight != null ? null : number("at", /^-?\d{1,5}$/)
  const second = at == null && fight == null ? number("second", /^\d{1,6}$/) : null
  if (game == null && second == null) return null
  const named = game != null && /^[\w-]{1,64}$/.test(player)
  const look = named ? readLook(query) : undefined
  return {
    game,
    at,
    second,
    ...(named ? { player } : {}),
    ...(look ? { look } : {}),
    ...(fight != null ? { fight } : {}),
  }
}

/** Where an address points in a match, or null where the match has no such place. */
export function targetOf(match: WatchMatch, address: WatchAddress | null, length: WatchLength): WatchTarget | null {
  if (!address) return null
  const { story, cuts } = match
  const { game, second, fight } = address
  if (game == null) return second != null && story.videos.length ? { video: story.videos[0], second } : null

  const chapter = story.chapters.find(({ number }) => number === game)
  if (!chapter?.video) return null
  const { video } = chapter
  // A fight is played from a little before it began; one that is not recorded any more, from where the address says.
  const at = fight == null ? address.at : fightAt({ fromSeconds: fightNear(chapter.fights, fight)?.from ?? fight })
  if (at != null && timed(chapter)) {
    const { zero, pauses, from } = chapter
    const named = at < 0 ? zero + at : gameToVideo(zero, pauses, Math.min(at, chapter.length))
    return { video, second: Math.max(from, named), game }
  }
  return { video, second: second ?? startOf(chapter, cuts, length) ?? chapter.link, game }
}

/** What a copied link says of the place the video stands at: seconds of the game, which a corrected 0:00 leaves true. */
export function shareOf({ place, match, chosen, video, second }: WatchView): {
  game?: number | null
  at?: number
  second?: number
} {
  if (!match) return {}
  if (!place || place.state === "UNKNOWN") {
    const { chapters } = match.story
    const shown = chapters[chosen]?.video === video ? chapters[chosen] : chapters.find((other) => other.video === video)
    return { game: shown?.number ?? null, second }
  }
  switch (place.state) {
    case "PLAY":
    case "PAUSE":
      return { game: place.chapter.number, at: Math.floor(place.clock) }
    case "DRAFT":
    case "WAIT":
      return { game: place.chapter.number, at: Math.floor(second - place.chapter.zero) }
    case "GAME":
    case "SPAN":
      return { game: place.chapter.number, second }
    default:
      return place.next ? { game: place.next.number } : {}
  }
}
