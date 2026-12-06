import type { CompetitionLineups, LineupGame, LineupHero } from "@aov/community-contracts"

export type PlayerGames = { played: number; won: number; mvps: number; most: { hero: LineupHero; count: number }[] }

/** The side whose picks name a player in a game, and the pick that does. */
function seatOf(game: LineupGame, player: number) {
  for (const side of ["BLUE", "RED"] as const) {
    const pick = (side === "BLUE" ? game.blue : game.red)?.picks.find((line) => line.player === player)
    if (pick) return { side, pick }
  }
  return null
}

/**
 * What a player did in the published games of a competition: how many, how many won, MVPs, the three heroes played
 * most. A game counts where a side's picks name the player, and where the game names them its MVP though no pick does:
 * the MVP played for the side that won, as the statistics' list of MVPs counts them. Heroes come from the picks alone.
 */
export function playerGames({ players, heroes, games }: CompetitionLineups, playerId: string): PlayerGames {
  const at = players.findIndex((player) => player.id === playerId)
  const picked = new Map<number, number>()
  let played = 0
  let won = 0
  let mvps = 0
  for (const game of at < 0 ? [] : games) {
    const seat = seatOf(game, at)
    const mvp = game.mvp === at
    if (!seat && !mvp) continue
    played += 1
    if (seat ? game.winner === seat.side : game.winner != null) won += 1
    if (mvp) mvps += 1
    if (seat) picked.set(seat.pick.hero, (picked.get(seat.pick.hero) ?? 0) + 1)
  }
  const most = [...picked]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3)
    .flatMap(([hero, count]) => (heroes[hero] ? [{ hero: heroes[hero], count }] : []))
  return { played, won, mvps, most }
}
