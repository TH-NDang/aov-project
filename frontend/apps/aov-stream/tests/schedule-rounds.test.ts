import assert from "node:assert/strict"
import { test } from "node:test"
import { hasRounds, openingBox, openingPart, scheduleRounds } from "../src/lib/schedule-rounds.ts"
import { competition, matchesOf, on, stage, winnerOf, type TestMatch } from "./fixtures/competition.ts"
import { league, leagueMatches } from "./fixtures/league.ts"

const ZONE = "Asia/Ho_Chi_Minh"

/** Three teams that meet twice, each meeting on a day of its own and every match numbered round 1, as imports do. */
const twice: TestMatch[] = [
  { key: "w1", a: "a", b: "b", score: [2, 0], label: "Week 1 · A vs B", scheduledAt: on(1) },
  { key: "w2", a: "a", b: "c", score: [2, 1], label: "Week 1 · A vs C", scheduledAt: on(2) },
  { key: "w3", a: "b", b: "c", score: [0, 2], label: "Week 2 · B vs C", scheduledAt: on(8) },
  { key: "w4", a: "b", b: "a", score: [2, 1], label: "Week 3 · B vs A", scheduledAt: on(15) },
  { key: "w5", a: "c", b: "a", label: "Week 3 · C vs A", scheduledAt: on(16) },
  { key: "w6", a: "c", b: "b", label: "Week 4 · C vs B", scheduledAt: on(22) },
]

const keys = (part: { boxes: { entries: { match: { key: string } }[] }[] }) =>
  part.boxes.map((box) => box.entries.map((entry) => entry.match.key).join(","))

test("a league whose teams meet twice reads as two legs of rounds, even where the plan says one leg", () => {
  const view = competition(twice, { stages: [league({ code: "RR", legs: 1 })] })
  const parts = scheduleRounds(matchesOf(view), ZONE)

  assert.deepEqual(
    parts.map((part) => [part.key, part.leg, part.legs]),
    [
      ["RR.1", 1, 2],
      ["RR.2", 2, 2],
    ],
  )
  assert.deepEqual(keys(parts[0]!), ["w1,w2", "w3"])
  assert.deepEqual(keys(parts[1]!), ["w4,w5", "w6"])
  assert.deepEqual(
    parts[1]!.boxes.map((box) => [box.kind, box.number, box.days]),
    [
      ["WEEK", 3, ["2026-11-15", "2026-11-16"]],
      ["WEEK", 4, ["2026-11-22"]],
    ],
  )
  assert.deepEqual(parts[0]!.days, ["2026-11-01", "2026-11-08"])
  assert.ok(hasRounds(parts))
})

test("a league played once is one part, a round to a box", () => {
  const view = competition(leagueMatches, { stages: [league()] })
  const [part, ...rest] = scheduleRounds(matchesOf(view), ZONE)

  assert.equal(rest.length, 0)
  assert.equal(part!.leg, null)
  assert.deepEqual(keys(part!), ["m1,m2", "m3,m4", "m5,m6"])
  assert.deepEqual(
    part!.boxes.map((box) => [box.kind, box.number]),
    [
      ["ROUND", 1],
      ["ROUND", 2],
      ["ROUND", 3],
    ],
  )
})

test("a filter keeps the rounds of the whole stage, leaving out boxes and legs without a match it keeps", () => {
  const view = competition(twice, { stages: [league({ code: "RR" })] })
  const parts = scheduleRounds(matchesOf(view), ZONE, (entry) => entry.match.key === "w6")

  assert.deepEqual(
    parts.map((part) => part.key),
    ["RR.2"],
  )
  assert.deepEqual(
    parts[0]!.boxes.map((box) => [box.kind, box.number]),
    [["WEEK", 4]],
  )
})

test("a bracket after the league is a part of its own, a round to a box in playing order", () => {
  const view = competition(
    [
      ...leagueMatches,
      { key: "s1", stageCode: "KO", a: "a", b: "d", score: [3, 1], scheduledAt: on(10) },
      { key: "s2", stageCode: "KO", a: "b", b: "c", score: [1, 3], scheduledAt: on(10) },
      { key: "f", stageCode: "KO", a: winnerOf("s1"), b: winnerOf("s2"), scheduledAt: on(12) },
    ],
    { stages: [league(), stage("KO")] },
  )
  const parts = scheduleRounds(matchesOf(view), ZONE)

  assert.deepEqual(
    parts.map((part) => part.key),
    ["RR", "KO"],
  )
  const bracket = parts[1]!
  assert.deepEqual(keys(bracket), ["s1,s2", "f"])
  assert.deepEqual(
    bracket.boxes.map((box) => [box.kind, box.round?.left]),
    [
      ["BRACKET", 1],
      ["BRACKET", 0],
    ],
  )
})

test("a stage of one match on one day is one box of everything", () => {
  const view = competition([{ key: "x", a: "a", b: "b", scheduledAt: on(3) }], {
    stages: [stage("SHOW", { format: "ROUND_ROBIN" })],
  })
  const parts = scheduleRounds(matchesOf(view), ZONE)

  assert.deepEqual(
    parts.map((part) => [part.key, part.boxes.map((box) => box.kind)]),
    [["SHOW", ["ALL"]]],
  )
  assert.equal(hasRounds(parts), false)
})

test("a reader starts on the part and the box of the next match, or on the first once all is played", () => {
  const view = competition(twice, { stages: [league({ code: "RR" })] })
  const parts = scheduleRounds(matchesOf(view), ZONE)
  const upcoming = (entry: { match: { key: string } }) => ["w5", "w6"].includes(entry.match.key)

  const part = openingPart(parts, upcoming)!
  assert.equal(part.key, "RR.2")
  assert.equal(openingBox(part, upcoming)!.number, 3)
  assert.equal(openingPart(parts, () => false)!.key, "RR.1")
})

test("nothing to read without matches", () => {
  assert.deepEqual(scheduleRounds([], ZONE), [])
})
