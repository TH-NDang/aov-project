import assert from "node:assert/strict"
import { test } from "node:test"
import { bracketChampion, bracketGrid, matchNumbers, roundsGrid } from "../src/bracket-layout.ts"
import { bracketLaneName, roundInLane, type MatchResult } from "../src/bracket-results.ts"
import { doubleElimination, eightInTwoLanes, english, game, knockout, vietnamese } from "./fixtures/bracket.ts"

const grid = (matches: MatchResult[]) => bracketGrid(matches, (match) => match)
const places = (matches: MatchResult[]) =>
  Object.fromEntries(grid(matches).nodes.map((node) => [node.match.key, [node.lane, node.column, node.row]]))

test("a match stands level with the middle of the two that feed it", () => {
  assert.deepEqual(places(knockout), {
    QF1: ["rounds", 0, 0],
    QF2: ["rounds", 0, 1],
    QF3: ["rounds", 0, 2],
    QF4: ["rounds", 0, 3],
    SF1: ["rounds", 1, 0.5],
    SF2: ["rounds", 1, 2.5],
    F: ["rounds", 2, 1.5],
  })
})

test("the lower lane stands under the upper one and the grand final between them", () => {
  const layout = grid(doubleElimination)

  assert.deepEqual(layout.lanes, [
    { key: "upper", row: 0 },
    { key: "lower", row: 2 },
    { key: "final", row: 1.5 },
  ])
  assert.deepEqual(places(doubleElimination).GF, ["final", 3, 1.5])
})

test("the lower lane starts in the first column, under the upper lane's first round, yet counts its rounds as played", () => {
  const nodes = Object.fromEntries(grid(eightInTwoLanes).nodes.map((node) => [node.match.key, node]))

  assert.deepEqual(
    ["L1", "L3", "LS", "LF", "GF"].map((key) => [nodes[key]!.column, nodes[key]!.played]),
    [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
    ],
  )
  assert.equal(grid(eightInTwoLanes).columns, 5)
})

test("only a winner's way is drawn, from each match to the next one in its lane", () => {
  const links = grid(doubleElimination).links.map(({ from, to, side }) => `${from.match.key}>${to.match.key}:${side}`)

  assert.deepEqual(links, ["US1>UF:a", "US2>UF:b", "LQ1>LS:a", "LQ2>LS:b", "LS>LF:b", "UF>GF:a", "LF>GF:b"])
})

test("matches are numbered column by column, the lower lane's before the upper's, the final last", () => {
  assert.deepEqual(Object.fromEntries(matchNumbers(grid(eightInTwoLanes))), {
    U1: 1,
    U2: 2,
    U3: 3,
    U4: 4,
    L1: 5,
    L2: 6,
    US1: 7,
    US2: 8,
    L3: 9,
    L4: 10,
    UF: 11,
    LS: 12,
    LF: 13,
    GF: 14,
  })
})

test("a match played earlier takes the smaller number in its column", () => {
  const early = { scheduledAt: "2026-06-06T08:00:00Z" }
  const late = { scheduledAt: "2026-06-06T11:00:00Z" }
  const layout = grid([
    game("A", 1, "a - b", late),
    game("B", 1, "c - d", early),
    game("C", 1, "e - f", late),
    game("D", 1, "g - h", early),
  ])

  assert.deepEqual(Object.fromEntries(matchNumbers(layout)), { B: 1, D: 2, A: 3, C: 4 })
})

test("a bracket crowns the winner of its one final", () => {
  assert.equal(bracketChampion(grid(eightInTwoLanes))?.team, "g")
  assert.equal(bracketChampion(grid(knockout))?.team, "a")
})

test("a stage where no match leads to another gives each round a column", () => {
  const layout = roundsGrid([game("A", 1, "a 1-0 b"), game("B", 1, "c 0-1 d"), game("C", 2, "a - d")], (m) => m)

  assert.deepEqual(
    layout.nodes.map((node) => [node.match.key, node.column, node.row]),
    [
      ["A", 0, 0],
      ["B", 0, 1],
      ["C", 1, 0],
    ],
  )
  assert.deepEqual([layout.columns, layout.rows, layout.links], [2, 2, []])
})

test("a round under the name of its lane leaves the lane out of its own name", () => {
  const names = Object.fromEntries(
    grid(eightInTwoLanes).nodes.map((node) => [node.match.key, roundInLane(node.round, vietnamese)]),
  )

  assert.deepEqual([names.U1, names.US1, names.UF], ["Tứ kết", "Bán kết", "Chung kết"])
  assert.deepEqual([names.L1, names.L3, names.LS, names.LF], ["Vòng 1", "Vòng 2", "Bán kết", "Chung kết"])
  assert.equal(names.GF, "Chung kết tổng")
  assert.deepEqual(
    [bracketLaneName("upper", english), bracketLaneName("lower", vietnamese), bracketLaneName("final", english)],
    ["Upper bracket", "Nhánh thua", null],
  )
})
