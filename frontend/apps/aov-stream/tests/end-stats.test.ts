import assert from "node:assert/strict"
import { test } from "node:test"
import type { PlayerStats } from "@aov/community-contracts"
import {
  damageShareOf,
  heroTally,
  kdaRatio,
  killShare,
  perGame,
  playerLines,
  sideFigures,
  sortPlayers,
  speaksFor,
} from "../src/lib/end-stats.ts"
import { feedOf, five, type TestGame } from "./fixtures/lineups.ts"

const read = (kills: number, deaths: number, assists: number, damageDealt: number | null = null): PlayerStats => ({
  kills,
  deaths,
  assists,
  damageDealt,
})
const seats = (letter: string) => [1, 2, 3, 4, 5].map((index) => `${letter}p${index}`)

const game = (id: string, extra: Partial<TestGame> = {}): TestGame => ({
  id,
  series: "s1",
  blue: { team: "x", picks: five("a"), players: seats("x") },
  red: { team: "y", picks: five("b"), players: seats("y") },
  ...extra,
})

test("kills, deaths and assists add up only over the games that read all three", () => {
  const feed = feedOf([
    game("g1", {
      winner: "BLUE",
      blue: { team: "x", picks: five("a"), players: seats("x"), stats: [read(4, 1, 6)] },
    }),
    game("g2", { blue: { team: "x", picks: five("a"), players: seats("x"), stats: [{ kills: 9 }] } }),
  ])

  const line = playerLines(feed.games).find(({ playerId }) => playerId === "xp1")!

  assert.deepEqual([line.tally.games, line.tally.scored, line.tally.kills], [2, 1, 4])
  assert.equal(kdaRatio(line.tally), 10)
  assert.equal(perGame(line.tally.kills, line.tally.scored), 4)
})

test("a game without deaths counts its kills and assists as they are", () => {
  assert.equal(kdaRatio({ scored: 1, kills: 3, deaths: 0, assists: 4 }), 7)
  assert.equal(kdaRatio({ scored: 0, kills: 0, deaths: 0, assists: 0 }), null)
})

test("a player's share of the team's kills is out of the games whose team kills are known", () => {
  const feed = feedOf([
    game("g1", {
      blue: { team: "x", picks: five("a"), players: seats("x"), stats: [read(2, 1, 3)], teamStats: { kills: 10 } },
    }),
    game("g2", { blue: { team: "x", picks: five("a"), players: seats("x"), stats: [read(5, 0, 5)] } }),
  ])

  const line = playerLines(feed.games).find(({ playerId }) => playerId === "xp1")!

  assert.equal(killShare(line.tally), 0.5)
})

test("a damage share needs the damage of all five players of the team", () => {
  const all = [
    read(1, 1, 1, 40000),
    read(1, 1, 1, 30000),
    read(1, 1, 1, 10000),
    read(1, 1, 1, 10000),
    read(1, 1, 1, 10000),
  ]
  const feed = feedOf([
    game("g1", { blue: { team: "x", picks: five("a"), players: seats("x"), stats: all } }),
    game("g2", { blue: { team: "x", picks: five("a"), players: seats("x"), stats: [read(1, 1, 1, 50000)] } }),
  ])

  const line = playerLines(feed.games).find(({ playerId }) => playerId === "xp1")!

  assert.equal(line.tally.dealtGames, 2)
  assert.equal(perGame(line.tally.damageDealt, line.tally.dealtGames), 45000)
  assert.equal(damageShareOf(line.tally), 0.4)
})

test("a hero adds up the games it was picked in, whoever played it", () => {
  const feed = feedOf([
    game("g1", { blue: { team: "x", picks: five("a"), players: seats("x"), stats: [read(3, 2, 1, 20000)] } }),
    game("g2", {
      blue: { team: "x", picks: five("c"), players: seats("x") },
      red: { team: "y", picks: ["a1", "b2", "b3", "b4", "b5"], players: seats("y"), stats: [read(1, 4, 5, 10000)] },
    }),
  ])

  const tally = heroTally(feed.games, "a1")

  assert.deepEqual([tally.games, tally.kills, tally.deaths, tally.damageDealt], [2, 4, 6, 30000])
})

test("players with too few games for an average stand after those with enough", () => {
  const feed = feedOf([
    game("g1", {
      blue: { team: "x", picks: five("a"), players: ["xp1", "xp2"], stats: [read(1, 1, 1), read(9, 0, 9)] },
    }),
    game("g2", {
      blue: { team: "x", picks: five("a"), players: ["xp1", "xp3"], stats: [read(1, 1, 1), read(2, 1, 2)] },
    }),
    game("g3", {
      blue: { team: "x", picks: five("a"), players: ["xp1", "xp3"], stats: [read(1, 1, 1), read(2, 1, 2)] },
    }),
  ])

  const sorted = sortPlayers(playerLines(feed.games), "kda", 2).map(({ playerId }) => playerId)

  assert.deepEqual(sorted.slice(0, 2), ["xp3", "xp1"])
  assert.ok(sorted.indexOf("xp2") > 1)
})

test("deaths put the players who died least first", () => {
  const feed = feedOf([
    game("g1", {
      blue: { team: "x", picks: five("a"), players: ["xp1", "xp2"], stats: [read(1, 5, 1), read(1, 2, 1)] },
    }),
  ])

  assert.deepEqual(
    sortPlayers(playerLines(feed.games), "deaths", 1)
      .slice(0, 2)
      .map(({ playerId }) => playerId),
    ["xp2", "xp1"],
  )
})

test("a team figure shows where either side knows it", () => {
  assert.deepEqual(sideFigures({ kills: 12, towers: 9 }, { kills: 4, dragons: 1 }), ["kills", "towers", "dragons"])
  assert.deepEqual(sideFigures(null, undefined), [])
})

test("a figure read in too few games does not speak for all of them", () => {
  assert.equal(speaksFor(0, 1), false)
  assert.equal(speaksFor(1, 9), true)
  assert.equal(speaksFor(2, 12), false)
  assert.equal(speaksFor(1, 905), false)
  assert.equal(speaksFor(47, 905), true)
})
