import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionStage, PlannedMatch, ResolvedMatch } from "@aov/community-contracts"
import { swissSheet, withSideTeam } from "../src/features/competition/model/swiss-sheet"

const TEAMS = "abcdefghijklmnop".split("")
const stage = { code: "SWISS", name: "Vòng Swiss", format: "CUSTOM", bestOf: 3 } as CompetitionStage
const slot = (teamId?: string) => (teamId ? { type: "TEAM" as const, teamId } : { type: "TBD" as const })
const match = (round: number, index: number, a?: string, b?: string): PlannedMatch => ({
  key: `r${round}-m${index}`,
  stageCode: "SWISS",
  round,
  bestOf: 3,
  a: slot(a),
  b: slot(b),
})

/** Five rounds of sixteen teams: the first round paired a-b, c-d, …, the rest still to be drawn. */
function plan() {
  const matches = [
    ...Array.from({ length: 8 }, (_, index) => match(1, index + 1, TEAMS[index * 2], TEAMS[index * 2 + 1])),
    ...[2, 3, 4, 5].flatMap((round) =>
      Array.from({ length: round === 4 ? 6 : round === 5 ? 3 : 8 }, (_, index) => match(round, index + 1)),
    ),
  ]
  return { matches, entrants: TEAMS.map((teamId) => ({ teamId, status: "QUALIFIED", note: "" })) }
}

/** The first round's first three matches won by the first team, the rest unplayed. */
const results = new Map<string, ResolvedMatch>(
  [1, 2, 3].map((index) => [`r1-m${index}`, { key: `r1-m${index}`, scoreA: 2, scoreB: 0, consistent: true }]),
)

test("a stage played on records is laid out by round and record", () => {
  const sheet = swissSheet(plan(), stage, results)!
  assert.equal(sheet.rounds, 5)
  assert.equal(sheet.need, 3)
  assert.deepEqual(
    sheet.columns.map((column) => column.groups.map(({ won, lost, capacity }) => `${won}-${lost}/${capacity}`)),
    [["0-0/8"], ["1-0/4", "0-1/4"], ["2-0/2", "1-1/4", "0-2/2"], ["2-1/3", "1-2/3"], ["2-2/3"], []],
  )
  assert.deepEqual(
    sheet.columns.map((column) => [...column.on, ...column.out].map(({ won, lost }) => `${won}-${lost}`)),
    [[], [], [], ["3-0", "0-3"], ["3-1", "1-3"], ["3-2", "2-3"]],
  )
})

test("a group suggests the teams holding its record that are not paired yet", () => {
  const sheet = swissSheet(plan(), stage, results)!
  const [up, down] = sheet.columns[1]!.groups
  assert.deepEqual(up!.waiting, ["a", "c", "e"], "the winners of the first round")
  assert.deepEqual(down!.waiting, ["b", "d", "f"], "the losers of the first round")
})

test("a team picked into a side counts at once and takes its match to its group", () => {
  const picked = withSideTeam(plan().matches, "r2-m6", "a", "b")
  const sheet = swissSheet({ ...plan(), matches: picked }, stage, results)!
  const [up, down] = sheet.columns[1]!.groups
  assert.ok(
    down!.matches.some(({ match }) => match.key === "r2-m6"),
    "b lost, so its match is a 0-1 match",
  )
  assert.ok(!up!.matches.some(({ match }) => match.key === "r2-m6"))
  assert.deepEqual(down!.waiting, ["d", "f"], "b is paired now")
  assert.deepEqual(sheet.paired.get(2), new Set(["b"]))
})

test("a side is put back to waiting for a team", () => {
  const picked = withSideTeam(plan().matches, "r2-m1", "a", "a")
  assert.deepEqual(picked.find((row) => row.key === "r2-m1")!.a, { type: "TEAM", teamId: "a" })
  const cleared = withSideTeam(picked, "r2-m1", "a", null)
  assert.deepEqual(cleared.find((row) => row.key === "r2-m1")!.a, { type: "TBD", label: null })
})

test("a league or a stage with a team twice in a round is no Swiss sheet", () => {
  assert.equal(swissSheet(plan(), { ...stage, format: "ROUND_ROBIN" }, results), null)
  const twice = withSideTeam(plan().matches, "r1-m2", "a", "a")
  assert.equal(swissSheet({ ...plan(), matches: twice }, stage, results), null)
})
