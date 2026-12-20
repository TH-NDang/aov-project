import assert from "node:assert/strict"
import { test } from "node:test"
import { stageResults } from "../src/lib/stage-results.ts"
import { competition, on, stage, type TestMatch } from "./fixtures/competition.ts"
import { tableThenBracket } from "./fixtures/table-then-bracket.ts"

const rowsOf = (view: ReturnType<typeof competition>, code: string, now = Date.parse(on(20))) =>
  stageResults(
    view,
    view.content.plan.stages.find((item) => item.code === code)!,
    now,
  ).flatMap(({ rows }) => rows.map(({ teamId, mark, on }) => [teamId, mark, on]))

test("a table lists its teams by place and marks those a later stage took on and those it put out", () => {
  assert.deepEqual(rowsOf(tableThenBracket(), "RR"), [
    ["a", "1", true],
    ["b", "2", true],
    ["c", "3", true],
    ["d", "4", true],
    ["e", "5", true],
    ["f", "6", true],
    ["g", "7", false],
    ["h", "8", false],
  ])
})

test("the last stage, a bracket, lists its teams by the places they finished in and sends nobody on", () => {
  assert.deepEqual(rowsOf(tableThenBracket(), "PO"), [
    ["b", "1", null],
    ["c", "2", null],
    ["a", "3", null],
    ["f", "4", null],
    ["d", "5–6", null],
    ["e", "5–6", null],
  ])
})

test("a stage played on records lists its teams by record, the best first, and says which records ended", () => {
  const played: TestMatch[] = [
    { key: "r1-1", a: "a", b: "b", score: [2, 0], round: 1 },
    { key: "r1-2", a: "c", b: "d", score: [2, 1], round: 1 },
    { key: "r1-3", a: "e", b: "f", score: [2, 0], round: 1 },
    { key: "r1-4", a: "g", b: "h", score: [2, 1], round: 1 },
    { key: "r2-1", a: "a", b: "c", score: [2, 1], round: 2 },
    { key: "r2-2", a: "e", b: "g", score: [2, 0], round: 2 },
    { key: "r2-3", a: "b", b: "d", score: [2, 0], round: 2 },
    { key: "r2-4", a: "f", b: "h", score: [2, 1], round: 2 },
    { key: "r3-1", a: "c", b: "b", round: 3 },
    { key: "r3-2", a: "g", b: "f", round: 3 },
  ]
  const view = competition(
    played.map((match) => ({ ...match, bestOf: 3, scheduledAt: on(match.round ?? 1) })),
    { stages: [stage("SW", { format: "CUSTOM", bestOf: 3 })], tournament: { status: "ONGOING" } },
  )
  const rows = rowsOf(view, "SW", Date.parse(on(2)) + 3_600_000)
  assert.deepEqual(
    rows.map(([, mark, on]) => [mark, on]),
    [
      ["2–0", true],
      ["2–0", true],
      ["1–1", null],
      ["1–1", null],
      ["1–1", null],
      ["1–1", null],
      ["0–2", false],
      ["0–2", false],
    ],
  )
  assert.deepEqual(new Set(rows.slice(0, 2).map(([team]) => team)), new Set(["a", "e"]))
})
