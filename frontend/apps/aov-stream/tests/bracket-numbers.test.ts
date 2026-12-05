import assert from "node:assert/strict"
import { test } from "node:test"
import { stageDrawing } from "../src/lib/bracket-rounds.ts"
import { matchNumbers } from "../src/lib/bracket-numbers.ts"
import { competition, loserOf, stage, winnerOf, type TestMatch } from "./fixtures/competition.ts"

// The double elimination of AIC 2026's playoffs, as its organizer numbers it; its hours are in UTC.
const at = (day: number, hour: string) => `2026-12-${day}T${hour}:00Z`
const playoffs: TestMatch[] = [
  { key: "uqf1", scheduledAt: at(17, "06:00"), round: 1 },
  { key: "uqf2", scheduledAt: at(17, "09:00"), round: 1 },
  { key: "uqf3", scheduledAt: at(18, "06:00"), round: 1 },
  { key: "uqf4", scheduledAt: at(18, "09:00"), round: 1 },
  {
    key: "lr1-1",
    scheduledAt: at(17, "12:30"),
    round: 1,
    a: loserOf("uqf1"),
    b: loserOf("uqf2"),
    title: { kind: "LOWER_ROUND", leg: null, round: 1, number: 1 },
  },
  {
    key: "lr1-2",
    scheduledAt: at(18, "12:30"),
    round: 1,
    a: loserOf("uqf3"),
    b: loserOf("uqf4"),
    title: { kind: "LOWER_ROUND", leg: null, round: 1, number: 2 },
  },
  {
    key: "usf1",
    scheduledAt: at(19, "06:00"),
    round: 2,
    a: winnerOf("uqf1"),
    b: winnerOf("uqf2"),
    title: { kind: "UPPER_SEMIFINAL", leg: null, round: null, number: 1 },
  },
  {
    key: "usf2",
    scheduledAt: at(19, "10:00"),
    round: 2,
    a: winnerOf("uqf3"),
    b: winnerOf("uqf4"),
    title: { kind: "UPPER_SEMIFINAL", leg: null, round: null, number: 2 },
  },
  {
    key: "lqf1",
    scheduledAt: at(20, "10:00"),
    round: 2,
    a: winnerOf("lr1-1"),
    b: loserOf("usf2"),
    title: { kind: "LOWER_ROUND", leg: null, round: 2, number: 1 },
  },
  {
    key: "lqf2",
    scheduledAt: at(20, "06:00"),
    round: 2,
    a: winnerOf("lr1-2"),
    b: loserOf("usf1"),
    title: { kind: "LOWER_ROUND", leg: null, round: 2, number: 2 },
  },
  {
    key: "uf",
    scheduledAt: at(26, "06:00"),
    round: 3,
    a: winnerOf("usf1"),
    b: winnerOf("usf2"),
    title: { kind: "UPPER_FINAL", leg: null, round: null, number: null },
  },
  {
    key: "lsf",
    scheduledAt: at(26, "10:00"),
    round: 3,
    a: winnerOf("lqf1"),
    b: winnerOf("lqf2"),
    title: { kind: "LOWER_SEMIFINAL", leg: null, round: null, number: null },
  },
  {
    key: "lf",
    scheduledAt: at(27, "04:00"),
    round: 4,
    a: winnerOf("lsf"),
    b: loserOf("uf"),
    title: { kind: "LOWER_FINAL", leg: null, round: null, number: null },
  },
  {
    key: "gf",
    scheduledAt: at(27, "11:00"),
    round: 5,
    a: winnerOf("uf"),
    b: winnerOf("lf"),
    title: { kind: "GRAND_FINAL", leg: null, round: null, number: null },
  },
]

test("a double elimination is numbered column by column, in the order the matches are played", () => {
  const ko = stage("KO", { format: "DOUBLE_ELIMINATION" })
  const view = competition(playoffs, { stages: [ko] })
  const numbers = matchNumbers(stageDrawing(view, view.content.plan.stages[0]!))
  const named = Object.fromEntries([...numbers].map(([key, number]) => [key, number]))
  assert.equal(named.uqf1, 1)
  assert.equal(named.uqf4, 4)
  assert.deepEqual([named["lr1-1"], named["lr1-2"]], [5, 6])
  assert.deepEqual([named.usf1, named.usf2], [7, 8])
  assert.deepEqual([named.lqf2, named.lqf1], [9, 10], "in the order they are played")
  assert.equal(named.uf, 11)
  assert.equal(named.lsf, 12)
  assert.equal(named.lf, 13)
  assert.equal(named.gf, 14)
})

test("without hours the lower bracket's matches of a column come before the upper's", () => {
  const ko = stage("KO", { format: "DOUBLE_ELIMINATION" })
  const view = competition(
    playoffs.map(({ scheduledAt: _, ...match }) => match),
    { stages: [ko] },
  )
  const numbers = matchNumbers(stageDrawing(view, view.content.plan.stages[0]!))
  assert.deepEqual(
    ["lr1-1", "lr1-2", "usf1", "usf2"].map((key) => numbers.get(key)),
    [5, 6, 7, 8],
  )
})
