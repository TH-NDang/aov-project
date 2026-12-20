import type { Lane } from "@aov/community-contracts"
import type { FeedHero, GameFeed } from "./game-feed.ts"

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

/** The players who played the most different heroes; of two as wide, the one who needed fewer games. */
export const widestPools = (lines: PlayerLine[], size: number, least: number) =>
  lines
    .filter((line) => line.games >= least)
    .sort((x, y) => y.heroes.length - x.heroes.length || x.games - y.games)
    .slice(0, size)
