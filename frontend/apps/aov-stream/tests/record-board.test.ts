import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionStage } from "@aov/community-contracts"
import { playedOnRecords, recordBoard } from "../src/lib/record-board.ts"
import { competition, stage, type TestMatch } from "./fixtures/competition.ts"

const NOW = Date.parse("2026-12-04T12:30:00Z")

/** The first round of a Swiss stage of eight teams, one match of it on now, and the open rounds after it. */
const swiss: TestMatch[] = [
  { key: "r1-1", a: "a", b: "b", round: 1, bestOf: 3, score: [2, 1], scheduledAt: "2026-12-03T06:00:00Z" },
  { key: "r1-2", a: "c", b: "d", round: 1, bestOf: 3, score: [0, 2], scheduledAt: "2026-12-03T09:00:00Z" },
  { key: "r1-3", a: "e", b: "f", round: 1, bestOf: 3, score: [2, 0], scheduledAt: "2026-12-04T06:00:00Z" },
  { key: "r1-4", a: "g", b: "h", round: 1, bestOf: 3, scheduledAt: "2026-12-04T12:00:00Z" },
  { key: "r2-1", round: 2 },
  { key: "r2-2", round: 2 },
  { key: "r3-1", round: 3 },
]

const board = (matches: TestMatch[], format = "CUSTOM") => {
  const view = competition(matches, { stages: [stage("SW", { format })] })
  return recordBoard(view, view.content.plan.stages[0] as CompetitionStage, NOW)
}

test("the teams of a Swiss stage stand in lanes of their records, the best record first", () => {
  const read = board(swiss)!
  assert.deepEqual(
    read.lanes.map(({ won, lost, teams }) => [`${won}-${lost}`, teams.map(({ id }) => id)]),
    [
      ["1-0", ["a", "d", "e"]],
      ["0-0", ["g", "h"]],
      ["0-1", ["b", "c", "f"]],
    ],
  )
})

test("a team on now is marked, and the first round is not done until its last match is", () => {
  const read = board(swiss)!
  const playing = read.lanes.flatMap(({ teams }) => teams.filter((team) => team.playing).map(({ id }) => id))
  assert.deepEqual(playing, ["g", "h"])
  assert.deepEqual([read.rounds, read.need, read.done], [3, 2, 0])
})

test("a record of a majority of wins takes the team on, one of losses puts it out", () => {
  const read = board([
    ...swiss.slice(0, 3),
    { key: "r1-4", a: "g", b: "h", round: 1, bestOf: 3, score: [2, 0] },
    { key: "r2-1", a: "a", b: "d", round: 2, bestOf: 3, score: [2, 0] },
    { key: "r2-2", a: "b", b: "c", round: 2, bestOf: 3, score: [2, 1] },
    { key: "r3-1", round: 3 },
  ])!
  assert.equal(read.done, 2)
  assert.deepEqual(read.lanes[0], { won: 2, lost: 0, ends: "ON", teams: [{ id: "a", playing: false }] })
  assert.deepEqual(read.lanes.at(-1), { won: 0, lost: 2, ends: "OUT", teams: [{ id: "c", playing: false }] })
})

test("a round robin, a bracket or a stage of fewer than three rounds is not read on records", () => {
  assert.equal(board(swiss, "ROUND_ROBIN"), null)
  assert.equal(board(swiss, "DOUBLE_ELIMINATION"), null)
  assert.equal(board(swiss.filter(({ round }) => round !== 3)), null)
  const twice = competition([...swiss, { key: "r1-5", a: "a", b: "c", round: 1 }], {
    stages: [stage("SW", { format: "CUSTOM" })],
  })
  assert.equal(playedOnRecords(twice, twice.content.plan.stages[0] as CompetitionStage), false)
})

/** Eight teams, three rounds: round 3 half played. */
const eight: TestMatch[] = [
  { key: "r1-1", a: "a", b: "b", round: 1, score: [2, 1] },
  { key: "r1-2", a: "c", b: "d", round: 1, score: [0, 2] },
  { key: "r1-3", a: "e", b: "f", round: 1, score: [2, 0] },
  { key: "r1-4", a: "g", b: "h", round: 1, score: [2, 0] },
  { key: "r2-1", a: "a", b: "d", round: 2, score: [2, 0] },
  { key: "r2-2", a: "e", b: "g", round: 2, score: [1, 2] },
  { key: "r2-3", a: "b", b: "c", round: 2, score: [2, 1] },
  { key: "r2-4", a: "f", b: "h", round: 2, score: [0, 2] },
  { key: "r3-1", a: "d", b: "e", round: 3, score: [2, 0] },
  { key: "r3-2", a: "b", b: "h", round: 3 },
]
/** As an import stores a Swiss stage: every match round 1, its round named only in the label. */
const imported = (matches: TestMatch[]): TestMatch[] =>
  matches.map(({ round, a, b, ...match }) => ({
    ...match,
    a,
    b,
    round: 1,
    bestOf: 3,
    label: `Vòng ${round} · ${typeof a === "string" ? a.toUpperCase() : "TBD"} vs ${typeof b === "string" ? b.toUpperCase() : "TBD"}`,
  }))

test("a Swiss stage stored as a round robin with its rounds in the labels is read on records", () => {
  const read = board(imported(eight), "ROUND_ROBIN")!
  assert.deepEqual([read.rounds, read.need, read.done], [3, 2, 2])
  assert.deepEqual(
    read.lanes.map(({ won, lost, ends, teams }) => [`${won}-${lost}`, ends, teams.map(({ id }) => id)]),
    [
      ["2-0", "ON", ["a", "g"]],
      ["2-1", "ON", ["d"]],
      ["1-1", null, ["b", "h"]],
      ["1-2", "OUT", ["e"]],
      ["0-2", "OUT", ["c", "f"]],
    ],
  )
  assert.deepEqual(board(imported(eight), "CUSTOM")?.rounds, 3)
})

test("a round robin whose rounds pair teams of different records, or where everyone meets, is not read on records", () => {
  const league: TestMatch[] = [
    { key: "1", a: "a", b: "b", round: 1, score: [2, 0] },
    { key: "2", a: "c", b: "d", round: 1, score: [2, 0] },
    { key: "3", a: "e", b: "f", round: 1, score: [2, 0] },
    { key: "4", a: "a", b: "d", round: 2 },
    { key: "5", a: "b", b: "e", round: 2 },
    { key: "6", a: "c", b: "f", round: 2 },
    { key: "7", a: "a", b: "f", round: 3 },
    { key: "8", a: "b", b: "c", round: 3 },
    { key: "9", a: "d", b: "e", round: 3 },
  ]
  assert.equal(board(imported(league), "ROUND_ROBIN"), null)
  const everyone: TestMatch[] = [
    { key: "1", a: "a", b: "b", round: 1 },
    { key: "2", a: "c", b: "d", round: 1 },
    { key: "3", a: "a", b: "c", round: 2 },
    { key: "4", a: "b", b: "d", round: 2 },
    { key: "5", a: "a", b: "d", round: 3 },
    { key: "6", a: "b", b: "c", round: 3 },
  ]
  assert.equal(board(imported(everyone), "ROUND_ROBIN"), null)
})
