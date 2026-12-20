import assert from "node:assert/strict"
import { test } from "node:test"
import { laneLeaders, playerLines, widestPools } from "../src/lib/player-lines.ts"
import { feedOf, five, type TestGame } from "./fixtures/lineups.ts"

/** Six games of team x: ann at the top lane, bob in the jungle, cat at the top lane of team y. */
const game = (index: number, winner: "BLUE" | "RED", top: string, mvp?: string): TestGame => ({
  id: `g${index}`,
  series: "s1",
  number: index,
  winner,
  mvp,
  blue: { team: "x", picks: [top, ...five("a").slice(1)], players: ["ann", "bob"] },
  red: { team: "y", picks: [`t${index % 2}`, ...five("b").slice(1)], players: ["cat"] },
})
const games = [
  game(1, "BLUE", "star", "ann"),
  game(2, "BLUE", "star", "bob"),
  game(3, "RED", "spare"),
  game(4, "BLUE", "star", "ann"),
  game(5, "RED", "other", "cat"),
  game(6, "BLUE", "spare"),
]
const lines = playerLines(feedOf(games))
const line = (id: string) => lines.find(({ playerId }) => playerId === id)!

test("a player counts the games their seat names, the wins of their side and the MVPs of those games", () => {
  assert.deepEqual(
    [line("ann").games, line("ann").wins, line("ann").mvps, line("ann").teamId, line("ann").lane],
    [6, 4, 2, "x", "TOP"],
  )
  assert.deepEqual([line("cat").wins, line("cat").mvps], [2, 1])
})

test("a player's heroes come played most first, the one won more first where level", () => {
  assert.deepEqual(
    line("ann").heroes.map(({ hero, games: played, wins }) => [hero.name, played, wins]),
    [
      ["STAR", 3, 3],
      ["SPARE", 2, 1],
      ["OTHER", 1, 0],
    ],
  )
})

test("a lane lists its players by MVPs, then wins", () => {
  assert.deepEqual(
    laneLeaders(lines, "TOP", 3).map(({ playerId }) => playerId),
    ["ann", "cat"],
  )
  assert.deepEqual(
    laneLeaders(lines, "JUNGLE", 3).map(({ playerId }) => playerId),
    ["bob"],
  )
})

test("a player with too few games is left off the lane", () => {
  const short = playerLines(feedOf(games.slice(0, 4)))
  assert.deepEqual(laneLeaders(short, "TOP", 3), [])
})

test("the widest pools come first, the one who needed fewer games first where level", () => {
  assert.deepEqual(
    widestPools(lines, 2, 1).map(({ playerId, heroes }) => [playerId, heroes.length]),
    [
      ["ann", 3],
      ["cat", 2],
    ],
  )
})
