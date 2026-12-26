import assert from "node:assert/strict"
import { test } from "node:test"
import { gamesOf, matchesBefore, meetingsBefore, sideBefore } from "../src/lib/match-before.ts"
import type { CompetitionMatch } from "../src/lib/match-model.ts"
import { competition, matchesOf, on, stage, type TestMatch } from "./fixtures/competition.ts"

const stages = [stage("GROUP", { format: "ROUND_ROBIN" }), stage("KO")]
const season: TestMatch[] = [
  { key: "r1", a: "a", b: "b", score: [3, 1], scheduledAt: on(1) },
  { key: "r2", a: "c", b: "a", score: [3, 0], scheduledAt: on(2) },
  { key: "r3", a: "a", b: "d", score: [3, 2], scheduledAt: on(3) },
  { key: "r4", a: "b", b: "c", score: [0, 3], scheduledAt: on(3) },
  { key: "r5", a: "a", b: "c", score: [3, 1], scheduledAt: on(4) },
  { key: "r6", a: "b", b: "d", scheduledAt: on(4) },
  { key: "today", a: "a", b: "b", score: [1, 3], scheduledAt: on(5) },
  { key: "final", a: "a", b: "c", score: [4, 0], stageCode: "KO", scheduledAt: on(9) },
]
const entries = matchesOf(competition(season, { stages }))
const match = (key: string) => entries.find((entry) => entry.match.key === key)!
const keys = (list: CompetitionMatch[]) => list.map((entry) => entry.match.key).sort()

test("only matches decided before this one began count, never this one or what came after", () => {
  assert.deepEqual(keys(matchesBefore(match("today"), entries)), ["r1", "r2", "r3", "r4", "r5"])
  assert.deepEqual(keys(matchesBefore(match("r3"), entries)), ["r1", "r2"])
})

test("matches without a time are placed by the order their stages were played in", () => {
  const untimed = matchesOf(
    competition(
      [
        { key: "g1", a: "a", b: "b", score: [3, 0] },
        { key: "g2", a: "a", b: "c", score: [3, 1] },
        { key: "k1", a: "a", b: "b", score: [0, 3], stageCode: "KO" },
        { key: "k2", a: "a", b: "c", stageCode: "KO" },
      ],
      { stages },
    ),
  )
  const at = (key: string) => untimed.find((entry) => entry.match.key === key)!
  // A played match cannot be placed among others of its stage, but follows the stages before its own.
  assert.deepEqual(keys(matchesBefore(at("k1"), untimed)), ["g1", "g2"])
  assert.deepEqual(keys(matchesBefore(at("g2"), untimed)), [])
  // One still to be played follows everything decided.
  assert.deepEqual(keys(matchesBefore(at("k2"), untimed)), ["g1", "g2", "k1"])
})

test("a side before a match has its record, its latest matches newest first and the run it was on", () => {
  const before = matchesBefore(match("today"), entries)
  const a = sideBefore(before, "a", 2)
  assert.deepEqual(a.record, { played: 4, won: 3, lost: 1, gamesWon: 9, gamesLost: 7 })
  assert.deepEqual(
    a.latest.map((mark) => [mark.entry.match.key, mark.won]),
    [
      ["r5", true],
      ["r3", true],
    ],
  )
  assert.equal(a.streak, 2)
  assert.equal(sideBefore(before, "b", 5).streak, -2)
})

test("a team that has not played yet has nothing before", () => {
  const side = sideBefore(matchesBefore(match("r1"), entries), "a", 3)
  assert.deepEqual(side.latest, [])
  assert.equal(side.streak, 0)
  assert.equal(side.record.played, 0)
})

test("meetings before say whether the first team won each", () => {
  const before = matchesBefore(match("final"), entries)
  assert.deepEqual(
    meetingsBefore(before, "b", "a").map(({ entry, won }) => [entry.match.key, won]),
    [
      ["today", true],
      ["r1", false],
    ],
  )
  assert.deepEqual(meetingsBefore(matchesBefore(match("today"), entries), "a", "c").length, 2)
})

test("the games before a match are those of the matches before it", () => {
  const recorded = entries.map((entry) => ({ ...entry, match: { ...entry.match, seriesId: `s-${entry.match.key}` } }))
  const before = matchesBefore(
    recorded.find((entry) => entry.match.key === "r3")!,
    recorded,
  )
  const games = recorded.map(({ match: { seriesId } }) => ({ seriesId }))
  assert.deepEqual(gamesOf(games, before), [{ seriesId: "s-r1" }, { seriesId: "s-r2" }])
})
