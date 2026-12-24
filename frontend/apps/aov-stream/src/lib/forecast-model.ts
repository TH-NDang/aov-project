import type {
  CertaintyRecord,
  ForecastRecord,
  GameForecast,
  HeroPush,
  MatchForecast,
  ScoreChance,
  TitleChance,
} from "@aov/community-contracts"

export type Slot = "a" | "b"

/** A record is told once it has this many matches: fewer say little. */
const ENOUGH_MATCHES = 10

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

/** How sure a chance is, with how often forecasts as sure as that were right; `levels` go from the least sure. */
export const certaintyOf = (chance: number, levels: CertaintyRecord[]) =>
  levels.filter(({ from }) => Math.max(chance, 1 - chance) >= from).at(-1)

/**
 * Chances in whole points that add up to what they do together, such as the 100 of one title or the 200 of the two places
 * in a final: the points lost by cutting go to those that lost the most.
 */
export function wholePoints(chances: number[]) {
  const exact = chances.map((chance) => chance * 100)
  const points = exact.map(Math.floor)
  const lost = Math.round(exact.reduce((sum, value) => sum + value, 0)) - points.reduce((sum, value) => sum + value, 0)
  const order = exact.map((value, index) => ({ index, part: value % 1 })).sort((a, b) => b.part - a.part)
  for (const { index } of order.slice(0, Math.max(0, lost))) points[index]! += 1
  return points
}

/** Teams listed by name in the race for a title; those after them share one line. */
const TITLE_ROWS = 8

/**
 * The race for a title: the likeliest teams with their chances in points, and what the teams after them have together.
 * `through` says a team plays the final already; `decided` that both finalists are known, so only the title is open.
 */
export function titleRace(titles: TitleChance[]) {
  const title = wholePoints(titles.map((team) => team.title))
  const finalist = wholePoints(titles.map((team) => team.finalist))
  const teams = titles.map((team, index) => ({
    ...team,
    titlePoints: title[index]!,
    finalPoints: finalist[index]!,
    through: team.finalist === 1,
  }))
  // One team over the limit takes the line that would stand for it.
  const shown = teams.length > TITLE_ROWS + 1 ? TITLE_ROWS : teams.length
  const rest = teams.slice(shown)
  return {
    teams: teams.slice(0, shown),
    rest: rest.length
      ? { count: rest.length, titlePoints: rest.reduce((sum, team) => sum + team.titlePoints, 0) }
      : null,
    decided: teams.length > 0 && teams.every((team) => team.through),
  }
}

/** Points as they are told: a chance is never 0 or 100 while it is one. */
export const toldPoints = (points: number) => (points < 1 ? "<1%" : points > 99 ? ">99%" : `${points}%`)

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

/** How often forecasts were right, in points; none after too few matches. */
export const rightPoints = ({ right, total }: ForecastRecord) =>
  total >= ENOUGH_MATCHES ? Math.round((right / total) * 100) : null

/**
 * The record to tell beside a match, and whether it is that of its own competition: one with few matches yet gives way to
 * that of the whole year.
 */
export function toldRecord(record: ForecastRecord, recent: ForecastRecord) {
  const own = record.total >= ENOUGH_MATCHES
  const told = own ? record : recent
  return told.total ? { ...told, own } : null
}
