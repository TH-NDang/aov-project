import assert from "node:assert/strict"
import { test } from "node:test"
import type { PlannedMatch } from "../src/competition.ts"
import { legName, stageLegs } from "../src/stage-legs.ts"

const vietnamese = (vi: string) => vi
const english = (_vi: string, en: string) => en

const team = (teamId: string) => ({ type: "TEAM", teamId }) as const
const match = (key: string, a: string, b: string, more: Partial<PlannedMatch> = {}): PlannedMatch => ({
  key,
  stageCode: "GROUP",
  round: 1,
  bestOf: 5,
  a: team(a),
  b: team(b),
  ...more,
})
const league = { code: "GROUP", format: "ROUND_ROBIN", legs: 2 }

test("the second meeting of two teams is in the second leg when no title names it", () => {
  const legs = stageLegs(league, [
    match("late", "B", "A", { scheduledAt: "2026-10-01T06:00:00Z" }),
    match("early", "A", "B", { scheduledAt: "2026-08-29T06:00:00Z" }),
  ])

  assert.equal(legs.legOf("early"), 1)
  assert.equal(legs.legOf("late"), 2)
})

test("rounds come before start times in the order of meetings", () => {
  const legs = stageLegs(league, [
    match("second", "A", "B", { round: 10, scheduledAt: "2026-08-01T06:00:00Z" }),
    match("first", "A", "B", { round: 1, scheduledAt: "2026-09-01T06:00:00Z" }),
  ])

  assert.equal(legs.legOf("first"), 1)
  assert.equal(legs.legOf("second"), 2)
})

test("a title that names a leg wins over the meetings", () => {
  const legs = stageLegs(league, [match("only", "A", "B", { title: { kind: "ROUND_ROBIN", leg: 2, round: 1 } })])

  assert.equal(legs.legOf("only"), 2)
  assert.deepEqual(legs.legs[0]!.matchKeys, [])
})

test("a stage whose teams meet twice has two legs even when it records one", () => {
  const legs = stageLegs({ ...league, legs: 1 }, [
    match("m1", "A", "B", { scheduledAt: "2026-02-27T07:00:00Z" }),
    match("m2", "B", "A", { scheduledAt: "2026-04-12T07:00:00Z" }),
  ])

  assert.equal(legs.count, 2)
  assert.deepEqual(
    legs.legs.map((leg) => leg.matchKeys),
    [["m1"], ["m2"]],
  )
})

test("a league in its first leg still has the legs it records", () => {
  const legs = stageLegs(league, [match("m1", "A", "B")])

  assert.equal(legs.count, 2)
  assert.deepEqual(legs.legs[1]!.matchKeys, [])
})

test("a bracket stage is one leg and matches of other stages have none", () => {
  const legs = stageLegs({ code: "PLAYOFF", format: "DOUBLE_ELIMINATION", legs: 1 }, [
    match("final", "A", "B", { stageCode: "PLAYOFF" }),
    match("group", "A", "B"),
  ])

  assert.equal(legs.count, 1)
  assert.equal(legs.legOf("final"), 1)
  assert.equal(legs.legOf("group"), undefined)
})

test("two legs are the first and the return leg, more legs are numbered", () => {
  assert.equal(legName(1, 2, vietnamese), "Lượt đi")
  assert.equal(legName(2, 2, vietnamese), "Lượt về")
  assert.equal(legName(2, 2, english), "Second leg")
  assert.equal(legName(3, 3, vietnamese), "Lượt 3")
  assert.equal(legName(1, 3, english), "Leg 1")
})
