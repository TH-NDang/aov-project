/*
 * What the games before a match say about it (ADR-077). A chance is a number from 0 to 1, and always that of team A, the
 * one the match names first; team B has the rest.
 */

/** How many decided matches the forecast made before them named the winner of. */
export type ForecastRecord = { right: number; total: number }

/** How sure a forecast is, by the chance it gives the team ahead. */
export type Certainty = "EVEN" | "SLIGHT" | "CLEAR"

/** How often forecasts as sure as this were right in the last year: those from `from` up to the next level. */
export type CertaintyRecord = ForecastRecord & { certainty: Certainty; from: number }

/** How likely a team still in a competition is to win it, and to play its final. */
export type TitleChance = { teamId: string; title: number; finalist: number }

/**
 * The chance of a match before it began, and `now` while it is being played. `fewGames` warns that one of the teams was
 * hardly seen before.
 */
export type MatchChance = {
  key: string
  teamAId: string
  teamBId: string
  chance: number
  now?: number
  fewGames: boolean
}

/**
 * The forecasts of a competition's matches; `recent` is the record over every competition in the last year and
 * `certainties` splits it by how sure the forecast was, the least sure first. `titles` are the teams that may still win
 * the competition, the likeliest first; empty until its bracket is drawn, and once it is won.
 */
export type CompetitionForecasts = {
  record: ForecastRecord
  recent: ForecastRecord
  certainties: CertaintyRecord[]
  matches: MatchChance[]
  titles: TitleChance[]
}

/** A final score, and how likely the match ends with it. */
export type ScoreChance = { a: number; b: number; chance: number }

/** The chance to win the match, and that of every score it may still end with. */
export type ExpectedMatch = { chance: number; scores: ScoreChance[] }

/**
 * How much a factor moves the chance of team A to win the match, below 0 where it speaks for team B: every result so far
 * with those of its region abroad, the last weeks, and the games the players have behind them.
 */
export type FactorPush = { factor: "RESULTS" | "FORM" | "EXPERIENCE"; push: number }

/** How much a hero moves the chance of its own team in the game, such as 0.03 for three points in a hundred. */
export type HeroPush = { heroId: string; push: number }

/**
 * A game at the score it began at: `chance` to win it before its draft, and `drafted` with the heroes picked once the
 * draft is done. `match` is the chance to win the match before the game. A game not recorded yet has no id.
 */
export type GameForecast = {
  id?: string
  number: number
  scoreA: number
  scoreB: number
  match: number
  chance: number
  drafted?: number
  heroesA: HeroPush[]
  heroesB: HeroPush[]
  winnerId?: string
}

/**
 * What was to be expected before the match and the factors that made it so, what is now while it is played, and each game;
 * an open one's next is last.
 */
export type MatchForecast = {
  key: string
  teamAId: string
  teamBId: string
  gamesA: number
  gamesB: number
  fewGames: boolean
  before: ExpectedMatch
  factors: FactorPush[]
  now?: ExpectedMatch
  games: GameForecast[]
  winnerId?: string
}

/** The forecast of one match, absent when there is none: a team is unknown or new, or the match may end level. */
export type MatchForecastAnswer = {
  record: ForecastRecord
  recent: ForecastRecord
  certainties: CertaintyRecord[]
  forecast?: MatchForecast
}
