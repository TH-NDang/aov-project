import assert from "node:assert/strict"
import { test } from "node:test"
import {
  currentRun,
  laneFoes,
  laneLeaders,
  playerLines,
  playerSeason,
  seasonGames,
  seasonTally,
  widestPools,
} from "../src/lib/player-lines.ts"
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

/** Games of one player at the top lane of team `team`, a new hero in each, won as `wins` says. */
const run = (player: string, team: string, wins: ("BLUE" | "RED")[]): TestGame[] =>
  wins.map((winner, index) => ({
    id: `${player}${index}`,
    series: `${player}s`,
    number: index + 1,
    winner,
    blue: { team, picks: [`${player}h${index}`, ...five("a").slice(1)], players: [player] },
    red: { team: `${team}z`, picks: five("b") },
  }))

test("the widest pools are left out where the list would only pick among players as wide in as many games", () => {
  const results = ["BLUE", "BLUE", "RED", "BLUE", "RED"] as const
  const even = playerLines(feedOf(["dan", "eve", "fay"].flatMap((id) => run(id, id, [...results]))))
  assert.deepEqual(widestPools(even, 2, 1), [])
  const ahead = playerLines(feedOf([...run("dan", "x", [...results]), ...run("eve", "y", [...results, "BLUE"])]))
  assert.deepEqual(
    widestPools(ahead, 1, 1).map(({ playerId }) => playerId),
    ["eve"],
  )
})

test("a player's season tells their heroes with MVPs, their stages in order and the teams they met", () => {
  const season = playerSeason(feedOf(games), "ann")!
  assert.equal(season.line.games, 6)
  assert.deepEqual(
    season.heroes.map(({ hero, games: played, mvps }) => [hero.name, played, mvps]),
    [
      ["STAR", 3, 2],
      ["SPARE", 2, 0],
      ["OTHER", 1, 0],
    ],
  )
  assert.deepEqual(
    season.rivals.map(({ key, games: played, wins }) => [key, played, wins]),
    [["y", 6, 4]],
  )
  assert.equal(playerSeason(feedOf(games), "nobody"), null)
})

test("a player's games come last played first, each with the hero met in their lane", () => {
  const played = seasonGames(feedOf(games), "ann")
  assert.deepEqual(
    played.map(({ game: { id }, pick, foe, won, mvp }) => [id, pick.hero.name, foe?.hero.name, won, mvp]),
    [
      ["g6", "SPARE", "T0", true, false],
      ["g5", "OTHER", "T1", false, false],
      ["g4", "STAR", "T0", true, true],
      ["g3", "SPARE", "T1", false, false],
      ["g2", "STAR", "T0", true, false],
      ["g1", "STAR", "T1", true, true],
    ],
  )
  assert.deepEqual(
    laneFoes(played.filter(({ pick }) => pick.hero.name === "STAR")).map(({ hero, games: met, wins }) => [
      hero.name,
      met,
      wins,
    ]),
    [
      ["T0", 2, 2],
      ["T1", 1, 1],
    ],
  )
  assert.deepEqual(seasonGames(feedOf(games), "nobody"), [])
})

test("a player's games add up only what their end screens told", () => {
  const [first, ...others] = games
  const told = { ...first!, blue: { ...first!.blue, stats: [{ kills: 4, deaths: 1, assists: 6 }] } }
  const all = seasonGames(feedOf([told, ...others]), "ann")
  const { scored, kills, deaths, assists } = seasonTally(all)
  assert.deepEqual([scored, kills, deaths, assists], [1, 4, 1, 6])
  assert.equal(seasonTally(all.filter(({ pick }) => pick.hero.name === "OTHER")).scored, 0)
})

test("a player's run is the result of their last game and how many games in a row ended so", () => {
  const ended = (...won: (boolean | null)[]) => won.map((result) => ({ won: result }))

  assert.deepEqual(currentRun(ended(true, true, false, true)), { won: true, games: 2 })
  assert.deepEqual(currentRun(ended(false, false, false)), { won: false, games: 3 })
  assert.deepEqual(currentRun(ended(true, null, true)), { won: true, games: 1 })
})

test("a player whose last game has no result, or who played none, is on no run", () => {
  assert.equal(currentRun([{ won: null }, { won: true }]), null)
  assert.equal(currentRun([]), null)
})
