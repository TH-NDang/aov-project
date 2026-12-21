import type {
  ArcanaAllocation,
  BuildPart,
  Catalog,
  HeroBuilds,
  Participant,
  PublishedGame,
  Reference,
  Selection,
} from "@aov/community-contracts"
import { arcanaStones, emblemSet, type EmblemSet } from "./build-view.ts"

/** The most games of one player on one hero whose emblems and arcana are read; the newest of them. */
export const KIT_GAMES = 10

/**
 * The games of a player on a hero, newest first as given, whose builds show an emblem: those are the games whose
 * record holds the whole set and the arcana page, which the builds of a hero leave out. At most `most` of them.
 */
export function kitGames(builds: HeroBuilds, games: string[], most = KIT_GAMES): string[] {
  const shown = new Set(builds.builds.filter((build) => build.enchantment != null).map((build) => build.gameId))
  return games.filter((game) => shown.has(game)).slice(0, most)
}

/** One way a player set up a hero, the game whose catalogue names its parts, and in how many games they used it. */
export type KitChoice<T> = { value: T; catalog: Catalog; games: number }
/** The emblem sets and arcana pages of a player on a hero, most used first, and the games that show any of each. */
export type PlayerKit = {
  sets: KitChoice<EmblemSet>[]
  setGames: number
  pages: KitChoice<ArcanaAllocation[]>[]
  pageGames: number
}

const selectionKey = ({ id, name }: Selection) => id ?? `~${(name ?? "").trim().toLowerCase()}`

const seatOf = (game: PublishedGame, playerId: string): Participant | undefined =>
  game.content.sides.flatMap((side) => side.participants).find((seat) => seat.playerId === playerId)

/** Choices counted under a key, most used first; of two used as often, the one met first. */
function tally<T>() {
  const met = new Map<string, KitChoice<T>>()
  return {
    add(key: string, value: T, catalog: Catalog) {
      const known = met.get(key)
      if (known) known.games += 1
      else met.set(key, { value, catalog, games: 1 })
    },
    choices: () => [...met.values()].sort((a, b) => b.games - a.games),
  }
}

/**
 * How a player set up a hero in some games, newest first: the same emblems, or the same stones the same number of
 * times, are one choice, named as the newest game that used it names them. A game that recorded only the main emblem
 * makes a choice of its own, since it says nothing of the rest of the set.
 */
export function playerKit(games: PublishedGame[], playerId: string): PlayerKit {
  const sets = tally<EmblemSet>()
  const pages = tally<ArcanaAllocation[]>()
  let setGames = 0
  let pageGames = 0
  for (const game of games) {
    const seat = seatOf(game, playerId)
    if (!seat) continue
    const set = emblemSet(seat)
    if (set) {
      setGames += 1
      const key = [...set.main, ...set.secondary].map(({ selection }) => selectionKey(selection)).join("|")
      sets.add(`${set.whole}:${key}`, set, game.catalog)
    }
    const stones = arcanaStones(seat, game.catalog)
    if (stones.length) {
      pageGames += 1
      const key = stones
        .map(({ selection, count }) => `${selectionKey(selection)}×${count}`)
        .sort()
        .join("|")
      pages.add(key, stones, game.catalog)
    }
  }
  return { sets: sets.choices(), setGames, pages: pages.choices(), pageGames }
}

const partReference = ({ id, name, iconUrl, tier }: BuildPart): Reference[] =>
  id ? [{ id, code: "", name, iconUrl, tier }] : []

/** The parts of a hero's builds as a catalogue, so their pictures are drawn and open their cards as a game's are. */
export const partsCatalog = ({ items, spells, enchantments }: HeroBuilds): Catalog => ({
  heroes: [],
  items: items.flatMap(partReference),
  spells: spells.flatMap(partReference),
  enchantments: enchantments.flatMap(partReference),
  arcana: [],
})

/** What a game record calls a part of a hero's builds. */
export const partSelection = ({ id, name }: BuildPart): Selection => ({ id: id ?? null, name })
