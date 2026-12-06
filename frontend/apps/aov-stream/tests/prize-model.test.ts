import assert from "node:assert/strict"
import { test } from "node:test"
import { awardShare, prizeBoard, teamPrize } from "../src/lib/prize-model.ts"
import { competition, on, stage, winnerOf, type TestMatch } from "./fixtures/competition.ts"

/** A table of four played to two games won, its last match still to come, then a bracket no line pays for. */
const table: TestMatch[] = [
  { key: "m1", bestOf: 3, a: "a", b: "b", score: [2, 0], scheduledAt: on(1) },
  { key: "m2", bestOf: 3, a: "c", b: "d", score: [2, 1], scheduledAt: on(1) },
  { key: "m3", bestOf: 3, a: "a", b: "c", score: [2, 1], scheduledAt: on(2) },
  { key: "m4", bestOf: 3, a: "b", b: "d", scheduledAt: on(2) },
  { key: "x1", stageCode: "PO", a: "e", b: "f", scheduledAt: on(5) },
]
const scores = [
  { stageCode: "RR", score: "2-0", amount: 30 },
  { stageCode: "RR", score: "2-1", amount: 20 },
  { stageCode: "RR", score: "1-2", amount: 10 },
  { stageCode: "RR", score: "0-2", amount: 0 },
]

test("while it is on, teams stand by the money they have taken, and teams that have taken part in nothing paid are left out", () => {
  const view = competition(table, {
    stages: [stage("RR", { format: "ROUND_ROBIN", bestOf: 3 }), stage("PO")],
    plan: { currency: "VND", prizes: [...scores, { place: "1", amount: 100 }] },
  })
  const board = prizeBoard(view, Date.parse(on(3)))
  assert.equal(board.over, false)
  assert.deepEqual(
    board.rows.map((row) => [row.teamId, row.total, row.won, row.lost]),
    [
      ["a", 50, 2, 0],
      ["c", 30, 1, 1],
      ["d", 10, 0, 1],
      ["b", 0, 0, 1],
    ],
  )
  assert.deepEqual([board.ended, board.matches], [3, 4])
})

/** A bracket of four that A wins over C; B and D go out in the semifinals. */
const bracket: TestMatch[] = [
  { key: "sf1", bestOf: 3, a: "a", b: "b", score: [2, 0], scheduledAt: on(1) },
  { key: "sf2", bestOf: 3, a: "c", b: "d", score: [2, 1], scheduledAt: on(1) },
  { key: "f", a: winnerOf("sf1"), b: winnerOf("sf2"), round: 2, score: [3, 1], scheduledAt: on(2) },
]

test("once it is over, teams stand in the order they finished, sharing the places of the round they went out in", () => {
  const view = competition(bracket, {
    tournament: { status: "FINISHED" },
    plan: {
      currency: "VND",
      prizes: [
        { place: "1", amount: 100 },
        { place: "2", amount: 50 },
        { place: "3-4", amount: 20 },
      ],
    },
  })
  const board = prizeBoard(view, Date.parse(on(3)))
  assert.equal(board.over, true)
  assert.deepEqual(
    board.rows.slice(0, 2).map((row) => [row.teamId, row.place, row.total]),
    [
      ["a", "1", 100],
      ["c", "2", 50],
    ],
  )
  assert.deepEqual(
    board.rows
      .slice(2)
      .map((row) => [row.teamId, row.place, row.total])
      .sort(),
    [
      ["b", "3–4", 20],
      ["d", "3–4", 20],
    ],
  )
})

test("a team's prize is what its place and its matches paid it; none where nothing", () => {
  const view = competition(bracket, {
    tournament: { status: "FINISHED" },
    plan: {
      currency: "VND",
      prizes: [
        { place: "1", amount: 100 },
        { place: "3-4", amount: 20 },
      ],
    },
  })
  assert.equal(teamPrize(view, "a", Date.parse(on(3))), 100)
  assert.equal(teamPrize(view, "d", Date.parse(on(3))), 20)
  assert.equal(teamPrize(view, "c", Date.parse(on(3))), null)
})

test("an award recorded without money takes its line: the whole to each where it says so, else shared", () => {
  const view = competition(bracket, {
    tournament: {
      status: "FINISHED",
      awards: [
        { title: "Đội hình tiêu biểu · Đường giữa", recipientName: "A1" },
        { title: "Đội hình tiêu biểu · Rừng", recipientName: "B1" },
        { title: "Fair play", recipientName: "A" },
        { title: "Fair play", recipientName: "C" },
      ],
    },
    plan: {
      currency: "VND",
      prizes: [
        { award: "Đội hình tiêu biểu", amount: 10, each: "ROLE" },
        { award: "Fair play", amount: 30 },
        { award: "MVP", amount: 7 },
        { award: "MVP chung kết", amount: 50 },
      ],
    },
  })
  assert.equal(awardShare(view, "Đội hình tiêu biểu · Đường giữa"), 10)
  assert.equal(awardShare(view, "fair play"), 15)
  // The Finals MVP reads alike in either language.
  assert.equal(awardShare(view, "Finals MVP"), 50)
  assert.equal(awardShare(view, "MVP chung kết"), 50)
  assert.equal(awardShare(view, "MVP"), 7)
  assert.equal(awardShare(view, "Best Jungler"), null)
})
