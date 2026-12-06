import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionStage } from "@aov/community-contracts"
import { groupHolds, swissMap, swissPlace } from "../src/lib/swiss-map.ts"
import { competition, stage, type TestMatch } from "./fixtures/competition.ts"

const teams = "abcdefghijklmnop".split("")
/** AIC 2026's Swiss stage: 16 teams, five rounds, three wins on and three losses out, BO5 where a record decides. */
const plan = (first: TestMatch[]): TestMatch[] => [
  ...first,
  ...[1, 2, 3, 4].map((n) => ({ key: `r2-${n}`, round: 2, bestOf: 3, day: "2026-12-05" })),
  ...[5, 6, 7, 8].map((n) => ({ key: `r2-${n}`, round: 2, bestOf: 3, day: "2026-12-06" })),
  ...[1, 2].map((n) => ({ key: `r3-${n}`, round: 3, bestOf: 5, day: "2026-12-09" })),
  ...[3, 4].map((n) => ({ key: `r3-${n}`, round: 3, bestOf: 3, day: "2026-12-09" })),
  ...[5, 6].map((n) => ({ key: `r3-${n}`, round: 3, bestOf: 3, day: "2026-12-10" })),
  ...[7, 8].map((n) => ({ key: `r3-${n}`, round: 3, bestOf: 5, day: "2026-12-10" })),
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ key: `r4-${n}`, round: 4, bestOf: 5 })),
  ...[1, 2, 3].map((n) => ({ key: `r5-${n}`, round: 5, bestOf: 5, day: "2026-12-13" })),
]
const round1 = (played: number): TestMatch[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((n) => ({
    key: `r1-${n + 1}`,
    a: teams[2 * n],
    b: teams[2 * n + 1],
    round: 1,
    bestOf: 3,
    scheduledAt: `2026-12-0${n < 4 ? 3 : 4}T0${6 + (n % 4)}:00:00Z`,
    ...(n < played ? { score: [2, n % 2] as [number, number] } : {}),
  }))

const map = (matches: TestMatch[]) => {
  const view = competition(matches, { stages: [stage("SW", { format: "CUSTOM" })] })
  return swissMap(view, view.content.plan.stages[0] as CompetitionStage)!
}

test("the map stands before anyone is paired: a column a round, the groups of each record, the exits between", () => {
  const read = map(plan(round1(0)))
  assert.deepEqual([read.need, read.rounds, read.columns.length], [3, 5, 6])
  const shape = read.columns.map(({ on, groups, out }) => [
    on.map(({ won, lost, places }) => `${won}-${lost}:${places}`),
    groups.map(({ won, lost, matches }) => `${won}-${lost}:${matches.length}`),
    out.map(({ won, lost, places }) => `${won}-${lost}:${places}`),
  ])
  assert.deepEqual(shape, [
    [[], ["0-0:8"], []],
    [[], ["1-0:4", "0-1:4"], []],
    [[], ["2-0:2", "1-1:4", "0-2:2"], []],
    [["3-0:2"], ["2-1:3", "1-2:3"], ["0-3:2"]],
    [["3-1:3"], ["2-2:3"], ["1-3:3"]],
    [["3-2:3"], [], ["2-3:3"]],
  ])
})

test("a group carries the best-of counts and the days of its matches, a known hour read in the organizer's calendar", () => {
  const read = map(plan(round1(0)))
  const [first] = read.columns[0]!.groups
  assert.deepEqual([first!.bestOf, first!.days], [[3], ["2026-12-03", "2026-12-04"]])
  const third = read.columns[2]!.groups
  assert.deepEqual(
    third.map(({ bestOf, days }) => [bestOf, days]),
    [
      [[5], ["2026-12-09"]],
      [[3], ["2026-12-09", "2026-12-10"]],
      [[5], ["2026-12-10"]],
    ],
  )
  assert.deepEqual(read.columns[3]!.groups[0]!.days, [])
})

test("a group's matches stand day by day as the organizer's sheet sets them apart, those with no day last", () => {
  const read = map(plan(round1(0)))
  const sittings = (column: number) =>
    read.columns[column]!.groups.map((group) =>
      group.sittings.map(({ day, bestOf, matches }) => `${day}:${bestOf.join("/")}:${matches.length}`),
    )
  assert.deepEqual(sittings(0), [["2026-12-03:3:4", "2026-12-04:3:4"]])
  assert.deepEqual(sittings(2), [["2026-12-09:5:2"], ["2026-12-09:3:2", "2026-12-10:3:2"], ["2026-12-10:5:2"]])
  assert.deepEqual(sittings(3), [["null:5:3"], ["null:5:3"]])
})

test("a paired match goes to the group of its teams' record, whatever its place in the plan", () => {
  const matches = plan(round1(8))
  // The plan lists a match of two losers first in the second round.
  matches[8] = { key: "r2-1", a: "b", b: "d", round: 2, bestOf: 3, day: "2026-12-05" }
  const read = map(matches)
  const [winners, losers] = read.columns[1]!.groups
  assert.deepEqual(
    [winners!.matches.map(({ match }) => match.key), losers!.matches.map(({ match }) => match.key)],
    [
      ["r2-2", "r2-3", "r2-4", "r2-5"],
      ["r2-1", "r2-6", "r2-7", "r2-8"],
    ],
  )
  assert.deepEqual(
    [winners!.waiting, losers!.waiting],
    [
      ["a", "c", "e", "g", "i", "k", "m", "o"],
      ["f", "h", "j", "l", "n", "p"],
    ],
  )
})

test("a followed team stands in the last frame that holds it: where it plays, waits to be paired, or ended its stage", () => {
  const opening = map(plan(round1(0)))
  assert.deepEqual([swissPlace(opening, "a"), swissPlace(opening, "z")], [{ column: 0, record: "0-0" }, null])
  assert.deepEqual(
    [groupHolds(opening.columns[0]!.groups[0]!, "p"), groupHolds(opening.columns[0]!.groups[0]!, "z")],
    [true, false],
  )
  // Every first match played: the winners wait in the group of 1-0, the losers in that of 0-1.
  const waiting = map(plan(round1(8)))
  assert.deepEqual(
    [swissPlace(waiting, "a"), swissPlace(waiting, "b")],
    [
      { column: 1, record: "1-0" },
      { column: 1, record: "0-1" },
    ],
  )
  // A beats C and then E, who beat G: A ends its stage at 3-0, E waits among those of 2-1.
  const matches = plan(round1(8))
  matches[8] = { key: "r2-1", a: "a", b: "c", round: 2, bestOf: 3, day: "2026-12-05", score: [2, 0] }
  matches[9] = { key: "r2-2", a: "e", b: "g", round: 2, bestOf: 3, day: "2026-12-05", score: [2, 1] }
  matches[16] = { key: "r3-1", a: "a", b: "e", round: 3, bestOf: 5, day: "2026-12-09", score: [3, 1] }
  const ended = map(matches)
  assert.deepEqual(
    [swissPlace(ended, "a"), swissPlace(ended, "e"), swissPlace(ended, "c")],
    [
      { column: 3, record: "3-0" },
      { column: 3, record: "2-1" },
      { column: 2, record: "1-1" },
    ],
  )
})
