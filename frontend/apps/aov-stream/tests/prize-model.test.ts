import assert from "node:assert/strict"
import { test } from "node:test"
import { awardShare, prizeBoard, teamPrize, type PrizeBoard } from "../src/lib/prize-model.ts"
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

/** Each place of a board as [place, what it pays each team, its teams, the slots still open]. */
const placesOf = (board: PrizeBoard) =>
  board.places.map(({ place, pays, teams, open }) => [place, pays, teams.map((team) => team.teamId), open])

test("while it is on, the places wait for their teams, and teams without one stand by the money they have taken", () => {
  const view = competition(table, {
    stages: [stage("RR", { format: "ROUND_ROBIN", bestOf: 3 }), stage("PO")],
    plan: { currency: "VND", prizes: [...scores, { place: "1", amount: 100 }] },
  })
  const board = prizeBoard(view, Date.parse(on(3)))
  assert.equal(board.over, false)
  assert.deepEqual(placesOf(board), [["1", 100, [], 1]])
  // E and F have played nothing the lines pay for, so they wait out of sight.
  assert.deepEqual(
    board.unplaced.map((team) => [team.teamId, team.total, team.won, team.lost]),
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
const podium = [
  { place: "1", amount: 100 },
  { place: "2", amount: 50 },
  { place: "3-4", amount: 20 },
]

test("once it is over, each place holds the teams that finished in it, and teams out in one round share theirs", () => {
  const view = competition(bracket, { tournament: { status: "FINISHED" }, plan: { currency: "VND", prizes: podium } })
  const board = prizeBoard(view, Date.parse(on(3)))
  assert.equal(board.over, true)
  assert.deepEqual(placesOf(board), [
    ["1", 100, ["a"], 0],
    ["2", 50, ["c"], 0],
    ["3–4", 20, ["b", "d"], 0],
  ])
  assert.deepEqual(board.unplaced, [])
})

test("a team out of the bracket takes its place, and the money of it, while the others still play", () => {
  const view = competition(
    [
      bracket[0]!,
      { key: "sf2", bestOf: 3, a: "c", b: "d", scheduledAt: on(4) },
      { key: "f", a: winnerOf("sf1"), b: winnerOf("sf2"), round: 2, scheduledAt: on(5) },
    ],
    { plan: { currency: "VND", prizes: podium } },
  )
  const board = prizeBoard(view, Date.parse(on(2)))
  assert.equal(board.over, false)
  assert.deepEqual(placesOf(board), [
    ["1", 100, [], 1],
    ["2", 50, [], 1],
    ["3–4", 20, ["b"], 1],
  ])
  assert.equal(board.ledger.teams.find((team) => team.teamId === "b")?.total, 20)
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
