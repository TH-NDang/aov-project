import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionSlot, PlannedMatch, ResolvedMatch } from "@aov/community-contracts"
import { boxParts, legSummaries, pickedLeg, roundBoxes } from "../src/features/competition/model/round-boxes"

const ZONE = "Asia/Ho_Chi_Minh"
const STAGE = { code: "RR", format: "ROUND_ROBIN", legs: 1 } as const
const team = (id: string): CompetitionSlot => ({ type: "TEAM", teamId: id })

/** A match of an imported league: every match numbered round 1, the round kept in its label, played at 12:00 local. */
const meet = (key: string, round: number, a: string, b: string, day: number): PlannedMatch => ({
  key,
  stageCode: "RR",
  round: 1,
  label: `Vòng ${round} · ${a.toUpperCase()} vs ${b.toUpperCase()}`,
  bestOf: 3,
  scheduledAt: `2026-10-${String(day).padStart(2, "0")}T05:00:00Z`,
  a: team(a),
  b: team(b),
})

const scored = (key: string, scoreA: number, scoreB: number): ResolvedMatch => ({
  key,
  teamAId: null,
  teamBId: null,
  scoreA,
  scoreB,
  consistent: true,
})

/** Three teams meeting twice, a round of one match a day, rounds 1 to 6. */
const league = [
  meet("m1", 1, "a", "b", 1),
  meet("m2", 2, "a", "c", 2),
  meet("m3", 3, "b", "c", 3),
  meet("m4", 4, "b", "a", 4),
  meet("m5", 5, "c", "a", 5),
  meet("m6", 6, "c", "b", 6),
]
const resolved = new Map([scored("m1", 2, 0), scored("m2", 1, 2), scored("m4", 2, 1)].map((row) => [row.key, row]))

test("an imported league is boxed by the rounds its labels name, not by its round numbers", () => {
  const boxes = roundBoxes("RR", league, ZONE, resolved)
  assert.deepEqual(
    boxes.map(({ kind, number, days, scored }) => [kind, number, days, scored]),
    [
      ["ROUND", 1, ["2026-10-01"], 1],
      ["ROUND", 2, ["2026-10-02"], 1],
      ["ROUND", 3, ["2026-10-03"], 0],
      ["ROUND", 4, ["2026-10-04"], 1],
      ["ROUND", 5, ["2026-10-05"], 0],
      ["ROUND", 6, ["2026-10-06"], 0],
    ],
  )
})

test("a filter keeps the round numbers and leaves out the boxes it empties", () => {
  const boxes = roundBoxes("RR", league, ZONE, resolved, new Set(["m2", "m5"]))
  assert.deepEqual(
    boxes.map((box) => [box.number, box.matches.map((match) => match.key)]),
    [
      [2, ["m2"]],
      [5, ["m5"]],
    ],
  )
})

test("matches that fall in no round and on one day make one box", () => {
  const loose = league.map((match) => ({ ...match, label: match.key, scheduledAt: "2026-10-01T05:00:00Z" }))
  const boxes = roundBoxes("RR", loose, ZONE, resolved)
  assert.equal(boxes.length, 1)
  assert.equal(boxes[0]!.kind, "ALL")
  assert.equal(boxes[0]!.matches.length, 6)
})

test("a league whose pairs meet twice offers both legs with their scores, days and rounds", () => {
  const legs = legSummaries(STAGE, league, ZONE, resolved)
  assert.deepEqual(
    legs.map(({ leg, count, total, scored, first, last, boxes, kind }) => ({
      leg,
      count,
      total,
      scored,
      first,
      last,
      boxes,
      kind,
    })),
    [
      { leg: 1, count: 2, total: 3, scored: 2, first: "2026-10-01", last: "2026-10-03", boxes: 3, kind: "ROUND" },
      { leg: 2, count: 2, total: 3, scored: 1, first: "2026-10-04", last: "2026-10-06", boxes: 3, kind: "ROUND" },
    ],
  )
  assert.deepEqual([...legs[1]!.keys], ["m4", "m5", "m6"])
  assert.equal(pickedLeg(legs, "2")?.leg, 2)
  assert.equal(pickedLeg(legs, "3"), undefined)
  assert.equal(pickedLeg(legs, undefined), undefined)
})

test("no legs to pick for a league played once or a stage of another format", () => {
  assert.deepEqual(legSummaries(STAGE, league.slice(0, 3), ZONE, resolved), [])
  assert.deepEqual(legSummaries({ ...STAGE, format: "SWISS" }, league, ZONE, resolved), [])
})

test("a league played twice splits its boxes by leg, and a filter leaves out the leg it empties", () => {
  const parts = boxParts(STAGE, league, ZONE, resolved)
  assert.deepEqual(
    parts.map((part) => [part.key, part.leg?.leg, part.boxes.map((box) => box.number)]),
    [
      ["leg-1", 1, [1, 2, 3]],
      ["leg-2", 2, [4, 5, 6]],
    ],
  )
  const narrowed = boxParts(STAGE, league, ZONE, resolved, new Set(["m5"]))
  assert.deepEqual(
    narrowed.map((part) => [part.key, part.leg?.total, part.boxes.map((box) => box.number)]),
    [["leg-2", 3, [5]]],
  )
})

test("a league played once is one part of every round, with no leg", () => {
  const parts = boxParts(STAGE, league.slice(0, 3), ZONE, resolved)
  assert.deepEqual(
    parts.map((part) => [part.key, part.leg, part.boxes.length]),
    [["all", undefined, 3]],
  )
})
