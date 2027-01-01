import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView } from "@aov/community-contracts"
import {
  listedShortNames,
  personProfile,
  playerProfile,
  playerStints,
  teamPlace,
  teamProfile,
} from "../src/lib/participant-model.ts"
import { competition, loserOf, on, stage, winnerOf } from "./fixtures/competition.ts"

const season = (id: string, year: number, tournament: object = {}) =>
  competition(
    [
      { key: "final", a: "a", b: "b", score: [4, 2], scheduledAt: on(1) },
      { key: "other", a: "c", b: "d", score: [3, 0], scheduledAt: on(1) },
    ],
    { id, tournament: { startsOn: `${year}-03-01`, year, status: "FINISHED", ...tournament } },
  )

/** The same season with one player on a team's roster. */
const registered = (view: CompetitionView, teamId: string, playerId = "p"): CompetitionView => ({
  ...view,
  content: {
    ...view.content,
    players: { [playerId]: { code: playerId, nickname: "Tester" } },
    rosters: [{ tournamentId: view.id, teamId, playerId, lane: "MID" }],
  },
})

test("a team's place is its line of the final table", () => {
  const view = season("s", 2026, { placements: [{ place: "3-4", teamId: "a", teamName: "Đội A" }] })

  assert.equal(teamPlace(view, "a"), "3-4")
})

test("a team out in the lower final of the last bracket is third, as the competition's podium says", () => {
  const view = competition(
    [
      { key: "usf1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1) },
      { key: "usf2", a: "c", b: "d", score: [3, 2], scheduledAt: on(1) },
      { key: "uf", a: winnerOf("usf1"), b: winnerOf("usf2"), round: 2, score: [3, 0], scheduledAt: on(2) },
      { key: "lr1", a: loserOf("usf1"), b: loserOf("usf2"), round: 2, score: [3, 1], scheduledAt: on(2) },
      { key: "lf", a: loserOf("uf"), b: winnerOf("lr1"), round: 3, score: [3, 2], scheduledAt: on(3) },
      { key: "gf", a: winnerOf("uf"), b: winnerOf("lf"), round: 4, score: [4, 2], scheduledAt: on(4) },
    ],
    { stages: [stage("PO", { format: "DOUBLE_ELIMINATION" })], tournament: { status: "FINISHED" } },
  )

  assert.deepEqual(
    ["a", "c", "b", "d", "e"].map((team) => teamPlace(view, team)),
    ["1", "2", "3", "4", null],
  )
})

test("a team's seasons come newest first with its matches and record", () => {
  const profile = teamProfile([season("old", 2024), season("new", 2026)], "a")!

  assert.deepEqual(
    profile.seasons.map(({ view, entries }) => [view.id, entries.length]),
    [
      ["new", 1],
      ["old", 1],
    ],
  )
  assert.deepEqual([profile.won, profile.lost], [2, 0])
})

test("a team no competition names has no profile", () => {
  assert.equal(teamProfile([season("s", 2026)], "nobody"), null)
})

test("a player's awards and place come from the team that registered them", () => {
  const view = registered(
    season("s", 2026, {
      placements: [{ place: "1", teamId: "a", teamName: "Đội A" }],
      awards: [{ title: "MVP", playerId: "p", recipientName: "Tester" }],
    }),
    "a",
  )
  const profile = playerProfile([view], "p")!

  assert.equal(profile.titles, 1)
  assert.deepEqual(profile.seasons[0]!.awards, ["MVP"])
  assert.equal(profile.lane, "MID")
})

test("a season says the name the tournament knew the player by, else the profile's nickname", () => {
  const renamed = registered(season("new", 2026), "a")
  renamed.content.rosters = [{ ...renamed.content.rosters[0]!, shownName: "JDust" }]

  const seasons = playerProfile([registered(season("old", 2025), "a"), renamed], "p")!.seasons

  assert.deepEqual(
    seasons.map(({ view, name }) => [view.id, name]),
    [
      ["new", "JDust"],
      ["old", "Tester"],
    ],
  )
})

test("a player goes by the name of their newest tournament", () => {
  const renamed = registered(season("new", 2026), "a")
  renamed.content.rosters = [{ ...renamed.content.rosters[0]!, shownName: "JDust" }]
  const older = registered(season("old", 2024), "a")
  older.content.rosters = [{ ...older.content.rosters[0]!, shownName: "KrataiA" }]

  assert.equal(playerProfile([older, renamed], "p")!.player.nickname, "JDust")
  assert.equal(playerProfile([registered(season("plain", 2026), "a"), older], "p")!.player.nickname, "Tester")
})

test("seasons in a row with one team are one stint", () => {
  const views = [
    registered(season("s1", 2023), "b"),
    registered(season("s2", 2024), "a"),
    registered(season("s3", 2026), "a"),
  ]
  const stints = playerStints(playerProfile(views, "p")!.seasons)

  assert.deepEqual(
    stints.map(({ teamId, from, to, seasons }) => [teamId, from, to, seasons]),
    [
      ["a", 2024, 2026, 2],
      ["b", 2023, 2023, 1],
    ],
  )
})

test("a person's roles come from the staff of a team and from the broadcast", () => {
  const view = season("s", 2026, {
    staff: [{ teamId: "a", pageId: "coach", role: "COACH", title: "Assistant coach" }],
    broadcast: [{ pageId: "coach", role: "GUEST_ANALYST" }],
  })
  view.content.people = { coach: { id: "coach", name: "Lam", published: false } }
  const profile = personProfile([view], "coach")!

  assert.deepEqual(profile.roles, ["COACH", "GUEST_ANALYST"])
  assert.deepEqual(profile.seasons[0]!.roles[0], { role: "COACH", title: "Assistant coach" })
  assert.equal(profile.seasons[0]!.team?.shortName, "A")
})

test("a list of teams goes by short names, telling apart two that share one by the words one adds", () => {
  const names = listedShortNames([
    { id: "dcg", name: "Deep Cross Gaming", shortName: "DCG" },
    { id: "dcg-w", name: "Deep Cross Gaming Nữ", shortName: "DCG" },
    { id: "sgp", name: "Saigon Phantom", shortName: "SGP" },
    { id: "other", name: "Some Other Team", shortName: "SGP" },
    { id: "one", name: "ONE Team", shortName: null },
    { id: "ea", name: "eArena", shortName: "eA" },
    { id: "ea-w", name: "eArena Nữ", shortName: "EA" },
  ])
  assert.deepEqual(Object.fromEntries(names), {
    dcg: "DCG",
    "dcg-w": "DCG Nữ",
    sgp: "SGP",
    other: "Some Other Team",
    one: "ONE Team",
    ea: "eA",
    "ea-w": "eA Nữ",
  })
})
