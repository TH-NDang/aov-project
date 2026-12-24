import assert from "node:assert/strict"
import { test } from "node:test"
import type { CertaintyRecord, GameForecast, MatchForecast, TitleChance } from "@aov/community-contracts"
import {
  certaintyOf,
  draftLean,
  factorLean,
  favourite,
  forecastRight,
  gameChance,
  nextGame,
  pushPoints,
  rightPoints,
  scoreColumns,
  sharePoints,
  titleRace,
  toldPoints,
  toldRecord,
  wholePoints,
  wonGames,
} from "../src/lib/forecast-model.ts"

const game = (number: number, chance: number, more: Partial<GameForecast> = {}): GameForecast => ({
  id: `g${number}`,
  number,
  scoreA: 0,
  scoreB: 0,
  match: chance,
  chance,
  heroesA: [],
  heroesB: [],
  ...more,
})
const match = (more: Partial<MatchForecast> = {}): MatchForecast => ({
  key: "m",
  teamAId: "a",
  teamBId: "b",
  before: { chance: 0.6, scores: [] },
  factors: [],
  games: [],
  gamesA: 40,
  gamesB: 40,
  fewGames: false,
  ...more,
})

test("the two chances add up to 100, and no team is told as sure to win", () => {
  assert.deepEqual(sharePoints(0.425), [43, 57])
  assert.deepEqual(sharePoints(0.999), [99, 1])
  assert.deepEqual(sharePoints(0), [1, 99])
})

test("a match that reads 50 to 50 has no favourite", () => {
  assert.equal(favourite(0.504), null)
  assert.equal(favourite(0.51), "a")
  assert.equal(favourite(0.49), "b")
})

test("an open match waits for its last game, a decided one for none", () => {
  const games = [game(1, 0.6, { winnerId: "a" }), game(2, 0.6)]
  assert.equal(nextGame(match({ games }))?.number, 2)
  assert.deepEqual(
    wonGames(match({ games })).map((won) => won.number),
    [1],
  )
  assert.equal(nextGame(match({ games: games.slice(0, 1) })), null)
  assert.equal(nextGame(match({ games, winnerId: "a" })), null)
  assert.equal(nextGame(match()), null)
})

test("a game counts with its draft where the heroes are known", () => {
  assert.equal(gameChance(game(1, 0.58)), 0.58)
  assert.equal(gameChance(game(1, 0.58, { drafted: 0.52 })), 0.52)
})

test("a draft leans by the points the two chances differ in as shown", () => {
  assert.equal(draftLean(game(1, 0.58)), null)
  assert.deepEqual(draftLean(game(1, 0.58, { drafted: 0.52 })), { side: "b", points: 6 })
  assert.deepEqual(draftLean(game(1, 0.496, { drafted: 0.514 })), { side: "a", points: 1 })
  assert.equal(draftLean(game(1, 0.501, { drafted: 0.504 })), null)
})

test("a factor speaks for the team it moves the chance towards, from half a point on", () => {
  assert.deepEqual(factorLean(0.052), { side: "a", points: 5 })
  assert.deepEqual(factorLean(-0.006), { side: "b", points: 1 })
  assert.equal(factorLean(-0.004), null)
})

test("a hero's part is told in whole points, never as minus zero", () => {
  const pushes = [
    { heroId: "x", push: 0.072 },
    { heroId: "y", push: -0.004 },
    { heroId: "z", push: -0.013 },
  ]
  assert.equal(pushPoints(pushes, "x"), 7)
  assert.ok(Object.is(pushPoints(pushes, "y"), 0))
  assert.equal(pushPoints(pushes, "z"), -1)
  assert.equal(pushPoints(pushes, "unseen"), null)
  assert.equal(pushPoints(pushes, undefined), null)
})

test("the likeliest score has the tallest column", () => {
  const columns = scoreColumns([
    { a: 2, b: 0, chance: 0.4 },
    { a: 2, b: 1, chance: 0.3 },
    { a: 1, b: 2, chance: 0.2 },
    { a: 0, b: 2, chance: 0.1 },
  ])
  assert.deepEqual(
    columns.map(({ winner, points }) => [winner, points]),
    [
      ["a", 40],
      ["a", 30],
      ["b", 20],
      ["b", 10],
    ],
  )
  assert.equal(columns[0].height, 1)
  assert.equal(columns[2].height, 0.5)
})

test("a forecast is right when the likelier team won", () => {
  assert.equal(forecastRight(match()), null)
  assert.equal(forecastRight(match({ winnerId: "a" })), true)
  assert.equal(forecastRight(match({ winnerId: "b" })), false)
  assert.equal(forecastRight(match({ winnerId: "b", before: { chance: 0.4, scores: [] } })), true)
})

test("a competition tells its own record once it has enough matches", () => {
  const recent = { right: 369, total: 541 }
  assert.deepEqual(toldRecord({ right: 27, total: 43 }, recent), { right: 27, total: 43, own: true })
  assert.deepEqual(toldRecord({ right: 3, total: 4 }, recent), { ...recent, own: false })
  assert.equal(toldRecord({ right: 0, total: 0 }, { right: 0, total: 0 }), null)
})

test("a chance is as sure as the team ahead is likely to win", () => {
  const levels: CertaintyRecord[] = [
    { certainty: "EVEN", from: 0.5, right: 37, total: 70 },
    { certainty: "SLIGHT", from: 0.55, right: 132, total: 219 },
    { certainty: "CLEAR", from: 0.7, right: 203, total: 252 },
  ]
  assert.equal(certaintyOf(0.5, levels)?.certainty, "EVEN")
  assert.equal(certaintyOf(0.437, levels)?.certainty, "SLIGHT")
  assert.equal(certaintyOf(0.7, levels)?.certainty, "CLEAR")
  assert.equal(certaintyOf(0.12, levels)?.right, 203)
  assert.equal(certaintyOf(0.6, []), undefined)
})

test("points add up to what the chances do together", () => {
  assert.deepEqual(wholePoints([1 / 3, 1 / 3, 1 / 3]), [34, 33, 33])
  assert.deepEqual(wholePoints([0.787, 0.687, 0.368, 0.158]), [79, 68, 37, 16])
  assert.deepEqual(wholePoints([]), [])
})

const chances = (...titles: number[]): TitleChance[] =>
  titles.map((title, index) => ({ teamId: `t${index}`, title, finalist: Math.min(1, title * 2) }))

test("a team already in the final is through, and with both there only the title is open", () => {
  const { teams, decided } = titleRace([
    { teamId: "a", title: 0.6, finalist: 1 },
    { teamId: "b", title: 0.3, finalist: 0.7 },
    { teamId: "c", title: 0.1, finalist: 0.3 },
  ])
  assert.deepEqual(
    teams.map(({ through, titlePoints }) => [through, titlePoints]),
    [
      [true, 60],
      [false, 30],
      [false, 10],
    ],
  )
  assert.equal(decided, false)
  assert.equal(titleRace(chances(0.6, 0.5)).decided, true)
  assert.equal(titleRace([]).decided, false)
})

test("a long race names eight teams and counts the others together", () => {
  const { teams, rest } = titleRace(chances(0.3, 0.2, 0.15, 0.1, 0.08, 0.07, 0.04, 0.03, 0.02, 0.01))
  assert.equal(teams.length, 8)
  assert.deepEqual(rest, { count: 2, titlePoints: 3 })
  assert.equal(titleRace(chances(0.3, 0.2, 0.15, 0.1, 0.08, 0.07, 0.04, 0.03, 0.03)).rest, null)
})

test("no chance is told as nothing or as sure", () => {
  assert.equal(toldPoints(0), "<1%")
  assert.equal(toldPoints(43), "43%")
  assert.equal(toldPoints(100), ">99%")
})

test("how often a forecast was right is told only after enough matches", () => {
  assert.equal(rightPoints({ right: 132, total: 219 }), 60)
  assert.equal(rightPoints({ right: 3, total: 9 }), null)
})
