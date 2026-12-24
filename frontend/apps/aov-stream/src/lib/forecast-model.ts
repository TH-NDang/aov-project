import type { ForecastRecord, GameForecast, HeroPush, MatchForecast, ScoreChance } from "@aov/community-contracts"

export type Slot = "a" | "b"

/** A competition's own record is told once it has this many matches; before that, that of the whole year. */
const OWN_RECORD = 10

/**
 * The chance of both teams in whole points that add up to 100. Neither is ever told as sure to win: a match is open until
 * it is played.
 */
export function sharePoints(chance: number): [a: number, b: number] {
  const a = Math.min(99, Math.max(1, Math.round(chance * 100)))
  return [a, 100 - a]
}

/** The team more likely to win; none when both read 50. */
export function favourite(chance: number): Slot | null {
  const [a, b] = sharePoints(chance)
  return a === b ? null : a > b ? "a" : "b"
}

/** The game an open match is in or waits for, which its games end with. */
export function nextGame({ games, winnerId }: MatchForecast): GameForecast | null {
  const last = games.at(-1)
  return winnerId || !last || last.winnerId ? null : last
}

/** The games already won, in order. */
export const wonGames = ({ games }: MatchForecast) => games.filter((game) => game.winnerId)

/** The chance to win a game as it was last known before it began: with its draft where the heroes are known. */
export const gameChance = (game: GameForecast) => game.drafted ?? game.chance

/** Which team its draft helps and by how many points, as the two chances on the page differ; none when they read alike. */
export function draftLean(game: GameForecast): { side: Slot; points: number } | null {
  if (game.drafted == null) return null
  const points = sharePoints(game.drafted)[0] - sharePoints(game.chance)[0]
  return points ? { side: points > 0 ? "a" : "b", points: Math.abs(points) } : null
}

/** Which team a factor speaks for and by how many points; none when it moves less than one. */
export function factorLean(push: number): { side: Slot; points: number } | null {
  const points = Math.round(Math.abs(push) * 100)
  return points ? { side: push > 0 ? "a" : "b", points } : null
}

/** What a hero gives its own team, in whole points: +2, 0 or -1. */
export function pushPoints(pushes: HeroPush[], heroId: string | null | undefined) {
  const push = pushes.find((hero) => hero.heroId === heroId)
  return push ? Math.round(push.push * 100) || 0 : null
}

/** The size of each score's column, of the likeliest one. */
export function scoreColumns(scores: ScoreChance[]) {
  const most = Math.max(...scores.map((score) => score.chance))
  return scores.map((score) => ({
    ...score,
    winner: (score.a > score.b ? "a" : "b") as Slot,
    points: Math.round(score.chance * 100),
    height: most ? score.chance / most : 0,
  }))
}

/** Whether the team more likely to win before the match won it; null while the match is open. */
export function forecastRight({ before, teamAId, winnerId }: MatchForecast): boolean | null {
  return winnerId ? before.chance >= 0.5 === (winnerId === teamAId) : null
}

/** The record to tell beside a match, and whether it is that of its own competition. */
export function toldRecord(record: ForecastRecord, recent: ForecastRecord) {
  const own = record.total >= OWN_RECORD
  const told = own ? record : recent
  return told.total ? { ...told, own } : null
}
