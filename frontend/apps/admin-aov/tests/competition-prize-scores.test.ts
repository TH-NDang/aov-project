import assert from "node:assert/strict"
import { test } from "node:test"
import type { PrizeLine } from "@aov/community-contracts"
import {
  nextTableKey,
  scorePairs,
  scoreTableKeys,
  stageBestOfs,
  tableLines,
  withScore,
  withTable,
} from "../src/features/competition/model/prize-scores"

const first = { stageCode: "GROUP", leg: 1 }
const lines: PrizeLine[] = [
  { place: "1", amount: 100 },
  { stageCode: "GROUP", leg: 1, score: "2-0", amount: 30 },
  { stageCode: "GROUP", leg: 1, score: "0-2", amount: 0 },
  { award: "MVP", amount: 5 },
]

test("a best-of's scores pair the winner's with the loser's, the widest first", () => {
  assert.deepEqual(scorePairs(5), [
    ["3-0", "0-3"],
    ["3-1", "1-3"],
    ["3-2", "2-3"],
  ])
  assert.deepEqual(scorePairs(1), [["1-0", "0-1"]])
})

test("a table's lines cover each score of the stage, keeping what the old lines paid for the same scores", () => {
  const next = tableLines({ stageCode: "GROUP", leg: 2 }, [3], lines.slice(1, 3))
  assert.deepEqual(
    next.map((line) => [line.leg, line.score, line.amount]),
    [
      [2, "2-0", 30],
      [2, "0-2", 0],
      [2, "2-1", 0],
      [2, "1-2", 0],
    ],
  )
})

test("a table's lines are swapped where they stood, and a score is set on its own line or added to the table", () => {
  assert.deepEqual(
    withTable(lines, first, []).map((line) => line.place ?? line.award),
    ["1", "MVP"],
  )
  const set = withScore(lines, first, "2-1", 20)
  assert.deepEqual(
    set.map((line) => line.score ?? line.place ?? line.award),
    ["1", "2-0", "0-2", "2-1", "MVP"],
  )
  assert.equal(withScore(set, first, "2-0", 25)[1]!.amount, 25)
})

test("a stage's best-ofs are its own and those its matches name, shortest first", () => {
  const plan = {
    stages: [{ code: "PO", bestOf: 5 }],
    matches: [
      { stageCode: "PO", bestOf: 5 },
      { stageCode: "PO", bestOf: 7 },
      { stageCode: "GROUP", bestOf: 3 },
    ],
  } as unknown as Parameters<typeof stageBestOfs>[0]
  assert.deepEqual(stageBestOfs(plan, "PO"), [5, 7])
  assert.deepEqual(
    tableLines({ stageCode: "PO", leg: null }, [5, 7]).map((line) => line.score),
    ["3-0", "0-3", "3-1", "1-3", "3-2", "2-3", "4-0", "0-4", "4-1", "1-4", "4-2", "2-4", "4-3", "3-4"],
  )
})

test("a new table takes a stage without one, else every leg of a stage whose legs have their own", () => {
  const stages = [{ code: "GROUP" }, { code: "PO" }]
  assert.deepEqual(nextTableKey(stages, scoreTableKeys(lines)), { stageCode: "PO", leg: null })
  assert.deepEqual(nextTableKey(stages, [first, { stageCode: "PO", leg: null }]), { stageCode: "GROUP", leg: null })
  assert.equal(
    nextTableKey(stages, [
      { stageCode: "GROUP", leg: null },
      { stageCode: "PO", leg: null },
    ]),
    null,
  )
})
