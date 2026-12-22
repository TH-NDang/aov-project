import type { Lane } from "@aov/community-contracts"
import { addGame, emptyTally, type EndTally } from "./end-stats.ts"
import {
  facing,
  wonBy,
  type FeedGame,
  type FeedHero,
  type FeedPick,
  type FeedSide,
  type GameFeed,
} from "./game-feed.ts"

/** A hero one player played, with the games and the wins on it. */
export type PlayerHero = { hero: FeedHero; games: number; wins: number }

/** What one player did in the games counted: their team and lane, games, wins, MVPs, and heroes played most first. */
export type PlayerLine = {
  playerId: string
  /** The team of the last game counted that seats them. */
  teamId: string | null
  /** The lane they played most often. */
  lane: Lane | null
  games: number
  wins: number
  mvps: number
  heroes: PlayerHero[]
}

/** Fewer games than this keep a player off the lists by lane and by pool: a substitute's one game tells little. */
export const PLAYER_LEAST_GAMES = 5

type Gathered = PlayerLine & { lanes: Map<Lane, number>; pool: Map<string, PlayerHero> }

/** Every player a seat of the games counted names. The games run from the last played, so the first seen team holds. */
export function playerLines({ games }: Pick<GameFeed, "games">): PlayerLine[] {
  const lines = new Map<string, Gathered>()
  for (const game of games)
    for (const side of game.sides) {
      const won = game.winner != null && game.winner === side.side
      for (const pick of side.picks) {
        if (!pick.playerId) continue
        const line = lines.get(pick.playerId) ?? {
          playerId: pick.playerId,
          teamId: side.teamId,
          lane: null,
          games: 0,
          wins: 0,
          mvps: 0,
          heroes: [],
          lanes: new Map(),
          pool: new Map(),
        }
        line.games += 1
        if (won) line.wins += 1
        if (game.mvpId === pick.playerId) line.mvps += 1
        if (pick.lane) line.lanes.set(pick.lane, (line.lanes.get(pick.lane) ?? 0) + 1)
        const hero = line.pool.get(pick.hero.key) ?? { hero: pick.hero, games: 0, wins: 0 }
        hero.games += 1
        if (won) hero.wins += 1
        line.pool.set(pick.hero.key, hero)
        lines.set(pick.playerId, line)
      }
    }
  return [...lines.values()].map(({ lanes, pool, ...line }) => ({
    ...line,
    lane: [...lanes].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null,
    heroes: [...pool.values()].sort((x, y) => y.games - x.games || y.wins - x.wins),
  }))
}

/**
 * The players of one lane named MVP most often, the one who won more first where they are level. A player's win rate is
 * nearly their team's, so it would only repeat the ranking of the teams.
 */
export const laneLeaders = (lines: PlayerLine[], lane: Lane, size: number) =>
  lines
    .filter((line) => line.lane === lane && line.games >= PLAYER_LEAST_GAMES)
    .sort((x, y) => y.mvps - x.mvps || y.wins - x.wins || y.games - x.games)
    .slice(0, size)

/**
 * The players who played the most different heroes; of two as wide, the one who needed fewer games. None where more
 * players than the list holds are as wide as the first in as many games: the list would only pick among equals, as early
 * in a competition, when everyone has played a new hero in every game.
 */
export function widestPools(lines: PlayerLine[], size: number, least: number): PlayerLine[] {
  const ranked = lines
    .filter((line) => line.games >= least)
    .sort((x, y) => y.heroes.length - x.heroes.length || x.games - y.games)
  const [first] = ranked
  const left = ranked[size]
  if (first && left && left.heroes.length === first.heroes.length && left.games === first.games) return []
  return ranked.slice(0, size)
}

/** A hero of one player's season, with the games that named them MVP on it. */
export type SeasonHero = PlayerHero & { mvps: number }
/** One part of one player's season: a stage, or a team they met. */
export type SeasonPart = { key: string; games: number; wins: number; mvps: number }

/** What one player did in the games counted, told by hero, by stage and by the teams they met, most games first. */
export type PlayerSeason = { line: PlayerLine; heroes: SeasonHero[]; stages: SeasonPart[]; rivals: SeasonPart[] }

/** One player's season in the games counted; null where no seat names them. Stages keep the order they were played. */
export function playerSeason(feed: Pick<GameFeed, "games">, playerId: string): PlayerSeason | null {
  const line = playerLines({
    games: feed.games.filter((game) =>
      game.sides.some((side) => side.picks.some((pick) => pick.playerId === playerId)),
    ),
  }).find((item) => item.playerId === playerId)
  if (!line) return null
  const heroes = new Map<string, SeasonHero>(line.heroes.map((hero) => [hero.hero.key, { ...hero, mvps: 0 }]))
  const stages = new Map<string, SeasonPart>()
  const rivals = new Map<string, SeasonPart>()
  const add = (parts: Map<string, SeasonPart>, key: string, won: boolean, mvp: boolean) => {
    const part = parts.get(key) ?? { key, games: 0, wins: 0, mvps: 0 }
    part.games += 1
    if (won) part.wins += 1
    if (mvp) part.mvps += 1
    parts.set(key, part)
  }
  // The games run from the last played, so the stages are walked from the first.
  for (const game of [...feed.games].reverse()) {
    const side = game.sides.find((item) => item.picks.some((pick) => pick.playerId === playerId))
    if (!side) continue
    const pick = side.picks.find((item) => item.playerId === playerId)!
    const won = game.winner != null && game.winner === side.side
    const mvp = game.mvpId === playerId
    if (mvp) heroes.get(pick.hero.key)!.mvps += 1
    add(stages, game.stage ?? "", won, mvp)
    const rival = game.sides.find((item) => item !== side)
    add(rivals, rival?.teamId ?? "", won, mvp)
  }
  return {
    line,
    heroes: [...heroes.values()],
    stages: [...stages.values()],
    rivals: [...rivals.values()].sort((x, y) => y.games - x.games || y.wins - x.wins),
  }
}

/** One game of one player: their side and pick, the side they met, the pick facing them in their lane, how it went. */
export type SeasonGame = {
  game: FeedGame
  side: FeedSide
  pick: FeedPick
  rival: FeedSide | null
  /** The other side's pick of the same lane, while both lanes are known. */
  foe: FeedPick | null
  won: boolean | null
  mvp: boolean
}

/** Every game counted that seats a player, the game played last first, as the feed runs. */
export function seasonGames(feed: Pick<GameFeed, "games">, playerId: string): SeasonGame[] {
  return feed.games.flatMap((game) => {
    const side = game.sides.find((item) => item.picks.some((pick) => pick.playerId === playerId))
    if (!side) return []
    const pick = side.picks.find((item) => item.playerId === playerId)!
    const rival = facing(game, side)
    const foe = (pick.lane && rival?.picks.find((item) => item.lane === pick.lane)) || null
    return [{ game, side, pick, rival, foe, won: wonBy(game, side), mvp: game.mvpId === playerId }]
  })
}

/** What the end screens of some games of a player add up to. */
export function seasonTally(games: Pick<SeasonGame, "game" | "side" | "pick">[]): EndTally {
  const tally = emptyTally()
  for (const { game, side, pick } of games) addGame(tally, game, side, pick)
  return tally
}

/** A hero met in a player's lane, with the games against it and those the player won. */
export type LaneFoe = { hero: FeedHero; games: number; wins: number }

/** The heroes a player met in their lane, met most first, the one beaten more first where level. */
export function laneFoes(games: SeasonGame[]): LaneFoe[] {
  const foes = new Map<string, LaneFoe>()
  for (const { foe, won } of games) {
    if (!foe) continue
    const line = foes.get(foe.hero.key) ?? { hero: foe.hero, games: 0, wins: 0 }
    line.games += 1
    if (won) line.wins += 1
    foes.set(foe.hero.key, line)
  }
  return [...foes.values()].sort((x, y) => y.games - x.games || y.wins - x.wins)
}

/** The run a player is on: the result of their last game and how many games in a row ended so; none while unknown. */
export function currentRun(games: Pick<SeasonGame, "won">[]): { won: boolean; games: number } | null {
  const won = games[0]?.won
  if (won == null) return null
  const broken = games.findIndex((game) => game.won !== won)
  return { won, games: broken < 0 ? games.length : broken }
}
