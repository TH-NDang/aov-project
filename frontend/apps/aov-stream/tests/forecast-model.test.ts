import assert from "node:assert/strict"
import { test } from "node:test"
import type { GameForecast, MatchForecast } from "@aov/community-contracts"
import {
  draftLean,
  factorLean,
  favourite,
  forecastRight,
  gameChance,
  nextGame,
  pushPoints,
  scoreColumns,
  sharePoints,
  toldRecord,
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
