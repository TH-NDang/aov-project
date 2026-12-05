import assert from "node:assert/strict"
import { test } from "node:test"
import { playerGames } from "../src/lib/player-games.ts"
import { mvpRecords } from "../src/lib/team-draft-model.ts"
import { feedOf, five, lineups, type TestGame } from "./fixtures/lineups.ts"

/** Ann plays "star" for X in the first two games and wins one; the third names her its MVP though no seat names her. */
const games: TestGame[] = [
  {
    id: "g1",
    series: "s1",
    winner: "BLUE",
    mvp: "ann",
    blue: { team: "x", picks: ["star", ...five("a").slice(1)], players: ["ann"] },
    red: { team: "y", picks: five("b") },
  },
  {
    id: "g2",
    series: "s1",
    number: 2,
    winner: "BLUE",
    blue: { team: "y", picks: five("b") },
    red: { team: "x", picks: ["star", ...five("a").slice(1)], players: ["ann"] },
  },
  {
    id: "g3",
    series: "s2",
    winner: "RED",
    mvp: "ann",
    blue: { team: "y", picks: five("b") },
    red: { team: "x", picks: five("a") },
  },
]

test("a player's games are those a seat names them in and those that name them the MVP", () => {
  const { played, won, mvps, most } = playerGames(lineups(games), "ann")
  assert.deepEqual([played, won, mvps], [3, 2, 2])
  // The game no seat names her in says which side won, not which hero she played.
  assert.deepEqual(
    most.map(({ hero, count }) => [hero.code, count]),
    [["star", 2]],
  )
})

test("a player's MVPs are as many as the statistics' list of MVPs counts", () => {
  const listed = mvpRecords(feedOf(games)).find(({ playerId }) => playerId === "ann")
  assert.equal(playerGames(lineups(games), "ann").mvps, listed?.games.length)
})

test("a player no game names has played none", () => {
  assert.deepEqual(playerGames(lineups(games), "cid"), { played: 0, won: 0, mvps: 0, most: [] })
})
