import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionStage, PlayerStats } from "@aov/community-contracts"
import { laneFields, laneScores, scoredStages, standingOf, standoutAxes } from "../src/lib/lane-field.ts"
import { feedOf, five, type TestGame } from "./fixtures/lineups.ts"

const seats = (team: number) => [1, 2, 3, 4, 5].map((lane) => `t${team}l${lane}`)

/**
 * Teams in pairs, each pair the same games over: the jungler of team n kills n times and deals n thousand damage in ten
 * minutes, takes part in every kill of the team, dies once and takes more the lower the team.
 */
const jungler = (team: number, extra: Partial<PlayerStats> = {}): (PlayerStats | null)[] => [
  null,
  { kills: team, deaths: 1, assists: 0, damageDealt: team * 1000, damageTaken: 9000 - team * 1000, ...extra },
  null,
  null,
  null,
]
const season = (teams = 6, games = 3, extra: Record<number, Partial<PlayerStats>> = {}): TestGame[] =>
  Array.from({ length: teams / 2 }, (_, pair) =>
    Array.from({ length: games }, (_, index) => {
      const side = (team: number, letter: string) => ({
        team: `t${team}`,
        picks: five(letter),
        players: seats(team),
        stats: jungler(team, extra[team]),
        teamStats: { kills: 10 },
      })
      return {
        id: `g${pair}-${index}`,
        series: "s1",
        seconds: 600,
        blue: side(pair * 2 + 1, "a"),
        red: side(pair * 2 + 2, "b"),
      }
    }),
  ).flat()

test("a player's score is the average of their places among the players of their lane", () => {
  const [field, ...others] = laneFields(feedOf(season()))
  assert.equal(others.length, 0)
  assert.equal(field!.lane, "JUNGLE")
  assert.deepEqual(
    field!.members.map(({ playerId }) => playerId),
    ["t6l2", "t5l2", "t4l2", "t3l2", "t2l2", "t1l2"],
  )
  const [first] = field!.members
  assert.deepEqual(first!.places.kills, { value: 6, rank: 1, of: 6, level: 10 })
  // 6,000 damage in ten minutes.
  assert.equal(first!.places.dealt!.value, 600)
  // Everybody dies as often: all of them stand in the middle.
  assert.equal(first!.places.deaths!.level, 5.5)
  assert.equal(first!.score.value, (10 + 10 + 10 + 5.5) / 4)
  assert.equal(first!.score.rank, 1)
  assert.equal(field!.middle.kills, 3.5)
})

test("damage taken has a place but no part in the score", () => {
  const plain = laneFields(feedOf(season()))[0]!
  const hurt = laneFields(feedOf(season(6, 3, { 6: { damageTaken: 90000 } })))[0]!
  assert.equal(plain.members[0]!.places.taken!.rank, 6)
  assert.equal(hurt.members[0]!.places.taken!.rank, 1)
  assert.equal(plain.members[0]!.score.value, hurt.members[0]!.score.value)
  // Nobody needs it to be scored.
  const unread = laneFields(feedOf(season(6, 3, { 6: { damageTaken: null } })))[0]!
  assert.equal(unread.members[0]!.places.taken, null)
  assert.equal(unread.members.length, 6)
})

test("fewer deaths stand higher", () => {
  const { members } = laneFields(feedOf(season(6, 3, { 1: { deaths: 0 }, 6: { deaths: 4 } })))[0]!
  const of = (id: string) => members.find(({ playerId }) => playerId === id)!.places.deaths!
  assert.deepEqual([of("t1l2").rank, of("t1l2").level], [1, 10])
  assert.deepEqual([of("t6l2").rank, of("t6l2").level], [6, 1])
})

test("too few games of a player, players of a lane or figures of a player give no score", () => {
  assert.deepEqual(laneFields(feedOf(season(6, 2))), [])
  assert.deepEqual(laneFields(feedOf(season(4))), [])
  assert.deepEqual(laneFields(feedOf(season(6, 3, { 6: { damageDealt: null } }))), [])
  const fields = laneFields(feedOf(season(8, 3, { 6: { damageDealt: null } })))
  assert.equal(standingOf(fields, "t6l2"), null)
  assert.equal(standingOf(fields, "t5l2")!.field.members.length, 7)
  assert.equal(laneScores(fields).size, 7)
})

test("a player stands out in the axes of the first fifth of their lane", () => {
  const fields = laneFields(feedOf(season(6, 3, { 6: { deaths: 4 } })))
  assert.deepEqual(standoutAxes(standingOf(fields, "t6l2")!.member), {
    strong: ["kills", "dealt", "involved"],
    weak: ["deaths"],
  })
  assert.deepEqual(standoutAxes(standingOf(fields, "t4l2")!.member), { strong: [], weak: [] })
})

test("a stage is looked at alone where its players are scored in every lane", () => {
  const all = { kills: 2, deaths: 1, assists: 3, damageDealt: 1000, damageTaken: 1000 }
  const games = season().map((game) => ({
    ...game,
    blue: { ...game.blue, stats: five("a").map(() => all) },
    red: { ...game.red, stats: five("b").map(() => all) },
  }))
  const feed = feedOf(games)
  const stage = (code: string) => ({ key: code, stage: { code } as CompetitionStage, patch: null, games: 9 })
  const parts = (played: string[], stages: string[]) =>
    scoredStages({
      ...feed,
      games: played.flatMap((code) => feed.games.map((game) => ({ ...game, stage: code }))),
      periods: stages.map(stage),
    }).map(({ key }) => key)
  assert.deepEqual(parts(["SWISS", "PLAYOFFS"], ["SWISS", "PLAYOFFS"]), ["SWISS", "PLAYOFFS"])
  assert.deepEqual(parts(["SWISS"], ["SWISS", "PLAYOFFS"]), ["SWISS"])
  // The only stage is the whole competition.
  assert.deepEqual(parts(["SWISS"], ["SWISS"]), [])
})
