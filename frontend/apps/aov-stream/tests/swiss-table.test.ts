import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionStage } from "@aov/community-contracts"
import { stageMeetings } from "../src/lib/meetings-model.ts"
import { recordBoard } from "../src/lib/record-board.ts"
import { swissTable } from "../src/lib/swiss-table.ts"
import { competition, stage, type TestMatch } from "./fixtures/competition.ts"

const NOW = Date.parse("2026-12-04T12:30:00Z")

/** Eight teams, three rounds of best-of-three, round 3 half played; the first two through meet in the playoffs. */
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
].map((match) => ({ ...match, bestOf: 3 }))

const table = (matches: TestMatch[]) => {
  const view = competition(matches, { stages: [stage("SW", { format: "CUSTOM" }), stage("PO")] })
  const sw = view.content.plan.stages[0] as CompetitionStage
  return swissTable(view, sw, recordBoard(view, sw, NOW)!, stageMeetings(view, "SW", null))
}

test("teams stand by record, then by games; the teams of one record share its places", () => {
  const { rows } = table(eight)
  assert.deepEqual(
    rows.map(({ team, won, lost, gameWins, gameLosses, places }) => [
      team,
      `${won}-${lost}`,
      `${gameWins}-${gameLosses}`,
      places.join("-"),
    ]),
    [
      ["a", "2-0", "4-1", "1-2"],
      ["g", "2-0", "4-1", "1-2"],
      ["d", "2-1", "4-2", "3-3"],
      ["b", "1-1", "3-3", "4-5"],
      ["h", "1-1", "2-2", "4-5"],
      ["e", "1-2", "3-4", "6-6"],
      ["c", "0-2", "1-4", "7-8"],
      ["f", "0-2", "0-4", "7-8"],
    ],
  )
})

test("the rounds after a team's stage ended are one cell that says how it ended", () => {
  const rows = new Map(table(eight).rows.map((row) => [row.team, row]))
  const kinds = (team: string) =>
    rows.get(team)!.cells.map((cell) => (cell.kind === "DONE" ? `${cell.kind}:${cell.ends}:${cell.span}` : cell.kind))
  assert.deepEqual(kinds("a"), ["MATCH", "MATCH", "DONE:ON:1"])
  assert.deepEqual(kinds("d"), ["MATCH", "MATCH", "MATCH"])
  assert.deepEqual(kinds("b"), ["MATCH", "MATCH", "MATCH"])
  assert.deepEqual(kinds("c"), ["MATCH", "MATCH", "DONE:OUT:1"])
})

test("a team through meets its first opponent of the next stage; rounds not paired yet keep their place", () => {
  const playoff: TestMatch = { key: "po-1", stageCode: "PO", a: "a", b: "g", round: 1 }
  const rows = new Map(table([...eight, playoff]).rows.map((row) => [row.team, row]))
  assert.equal(rows.get("a")!.next?.entry.match.key, "po-1")
  assert.equal(rows.get("a")!.next?.opponentId, "g")
  assert.equal(rows.get("d")!.next, null)
  assert.equal(rows.get("c")!.next, null)
  const early = table([...eight.slice(0, 4), { key: "r2-1", round: 2 }, { key: "r3-1", round: 3 }])
  assert.deepEqual(
    early.rows[0]!.cells.map(({ kind }) => kind),
    ["MATCH", "AHEAD", "AHEAD"],
  )
})
