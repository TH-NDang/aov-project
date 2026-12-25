import assert from "node:assert/strict"
import { test } from "node:test"
import { findOffers, offersNamed, type FindOffer } from "../src/lib/find-offers.ts"
import { NOTHING_ASKED } from "../src/lib/finder-model.ts"
import { heroByKey } from "../src/lib/game-feed.ts"
import { feedOf, five, type TestGame } from "./fixtures/lineups.ts"

/** X met Y twice and Z once; "star" is X's in every game, "feared" was only ever banned. */
const games: TestGame[] = [
  {
    id: "g1",
    series: "s1",
    blue: { team: "x", picks: ["star", ...five("a").slice(1)], players: ["ann"], bans: ["feared"] },
    red: { team: "y", picks: five("b"), players: ["bea"] },
  },
  {
    id: "g2",
    series: "s1",
    blue: { team: "y", picks: five("b"), players: ["bea"], bans: ["feared"] },
    red: { team: "x", picks: ["star", ...five("c").slice(1)], players: ["ann"] },
  },
  {
    id: "g3",
    series: "s3",
    blue: { team: "z", picks: five("d") },
    red: { team: "x", picks: ["star", ...five("e").slice(1)], players: ["ann"] },
  },
]
const feed = feedOf(games)
const keys = (list: FindOffer[]) => list.map(({ key, games: count }) => [key, count])

test("teams are offered for side A with the games each played, the one with most first", () => {
  assert.deepEqual(keys(findOffers(feed, NOTHING_ASKED).teams), [
    ["x", 3],
    ["y", 2],
    ["z", 1],
  ])
})

test("once side A has a team, teams are offered as the one it met", () => {
  const offers = findOffers(feed, { ...NOTHING_ASKED, team: "x" })
  assert.equal(offers.opponent, true)
  assert.deepEqual(keys(offers.teams), [
    ["y", 2],
    ["z", 1],
  ])
  assert.equal(offers.teams[0]!.next.opp, "y")
})

test("a hero only ever banned is offered as banned", () => {
  const heroes = findOffers(feed, NOTHING_ASKED).heroes
  const feared = heroes.find(({ key }) => key === "feared")!
  assert.equal(feared.banned, true)
  assert.deepEqual(
    feared.next.ban.map(({ key }) => key),
    ["feared"],
  )
  const star = heroes.find(({ key }) => key === "star")!
  assert.equal(star.banned, false)
  assert.deepEqual([star.games, star.next.pick.map(({ key }) => key)], [3, ["star"]])
})

test("heroes picked are offered before heroes only banned, which outnumber them", () => {
  const heroes = findOffers(feed, { ...NOTHING_ASKED, player: "ann" }).heroes
  assert.deepEqual(
    heroes.map(({ key, banned }) => [key, banned]),
    [
      ["star", false],
      ["feared", true],
    ],
  )
})

test("a hero asked about already is not offered again", () => {
  const star = heroByKey(feed, "star")!
  const heroes = findOffers(feed, { ...NOTHING_ASKED, pick: [star] }).heroes
  assert.equal(
    heroes.some(({ key }) => key === "star"),
    false,
  )
})

test("players are offered with their team", () => {
  const players = findOffers(feed, { ...NOTHING_ASKED, team: "x" }).players
  assert.deepEqual(keys(players), [["ann", 3]])
  assert.equal(players[0]!.teamId, "x")
})

test("offers are found by any of their names, typed without marks or spaces", () => {
  const { teams } = findOffers(feed, NOTHING_ASKED)
  assert.deepEqual(keys(offersNamed(teams, "đội y")), [["y", 2]])
  assert.deepEqual(keys(offersNamed(teams, "Z")), [["z", 1]])
  assert.equal(offersNamed(teams, " ").length, 3)
})
