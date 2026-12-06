import assert from "node:assert/strict"
import test from "node:test"
import type { CompetitionPlan, PlannedMatch, PrizeLine, ResolvedMatch } from "../src/competition.ts"
import { prizeLedger } from "../src/prize-money.ts"

const million = 1_000_000
/** AOG Winter 2026: places, then each score of a group match in the first and the second leg, in millions of dong. */
const places: PrizeLine[] = [
  { place: "1", amount: 1000 * million },
  { place: "2", amount: 500 * million },
  { place: "3", amount: 200 * million },
  { place: "4", amount: 150 * million },
  { place: "5-6", amount: 60 * million },
]
const scores = ["3-0", "3-1", "3-2", "2-3", "1-3", "0-3"]
const legLines = (leg: number, amounts: number[]): PrizeLine[] =>
  scores.map((score, index) => ({ stageCode: "GROUP", leg, score, amount: amounts[index]! * million }))
const aog = [...places, ...legLines(1, [50, 40, 30, 20, 10, 0]), ...legLines(2, [80, 65, 50, 30, 15, 0])]

const team = (teamId: string) => ({ type: "TEAM", teamId }) as const
const match = (key: string, a: string, b: string, round: number, stageCode = "GROUP"): PlannedMatch => ({
  key,
  stageCode,
  round,
  bestOf: 5,
  a: team(a),
  b: team(b),
})
const stage = (code: string, format = "ROUND_ROBIN", legs = 2) => ({
  code,
  name: code,
  format,
  bestOf: 5,
  legs,
  winPoints: 1,
  lossPoints: 0,
  advance: 0,
  tieBreakers: [],
  sourceUrl: "",
})
const entrant = (teamId: string) => ({ teamId, status: "CONFIRMED", note: "" })

/** Every pair of teams meets once in the first leg (round 1) and once in the second (round 2). */
function league(ids: string[], lines: PrizeLine[]) {
  const matches: PlannedMatch[] = []
  for (const round of [1, 2])
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => matches.push(match(`${round}:${a}:${b}`, a, b, round))))
  return {
    prizes: lines,
    stages: [stage("GROUP")],
    matches,
    entrants: ids.map(entrant),
  } satisfies Pick<CompetitionPlan, "prizes" | "stages" | "matches" | "entrants">
}
const score = (key: string, scoreA: number, scoreB: number, consistent = true): ResolvedMatch => ({
  key,
  scoreA,
  scoreB,
  consistent,
})

const nine = ["FPL", "BME", "SGP", "BOX", "GAM", "FL", "1S", "TS", "RRQ"]

test("AOG Winter 2026 pays its announced 6,650,000,000 dong before a match is played", () => {
  const ledger = prizeLedger(league(nine, aog), [])
  assert.equal(ledger.tables.length, 2)
  assert.deepEqual(
    ledger.tables.map(({ matches, least, most }) => [matches, least, most]),
    [
      [36, 1800 * million, 1800 * million],
      [36, 2880 * million, 2880 * million],
    ],
  )
  assert.deepEqual(ledger.total, { least: 6650 * million, most: 6650 * million, whole: true })
  assert.equal(ledger.teams.length, 9)
  assert.ok(ledger.teams.every((money) => money.total === 0))
})

test("once every match is played and every place is known, the teams hold the whole of it", () => {
  const plan = league(nine, aog)
  // The team listed first wins each match, by a score that turns with the match.
  const results = plan.matches.map((item, index) => score(item.key, 3, index % 3))
  const finish = new Map(nine.map((id, index) => [id, ["1", "2", "3", "4", "5–6", "5–6", "7", "8", "9"][index]!]))
  const ledger = prizeLedger(plan, results, finish)
  const held = ledger.teams.reduce((sum, money) => sum + money.total, 0)
  assert.equal(held, 6650 * million)
  assert.deepEqual(ledger.places, { total: 1970 * million, paid: 1970 * million })
  assert.deepEqual(ledger.matches, { paid: 4680 * million, least: 0, most: 0 })
  const fpl = ledger.teams.find((money) => money.teamId === "FPL")!
  assert.equal(fpl.byPlace, 1000 * million)
  assert.equal(fpl.won, 16)
  assert.equal(fpl.lost, 0)
  const rrq = ledger.teams.find((money) => money.teamId === "RRQ")!
  assert.equal(rrq.won, 0)
  assert.equal(rrq.byPlace, 0)
})

test("each side of a match takes the amount of the score it ended with, in the leg the match is in", () => {
  const plan = league(["A", "B", "C"], aog)
  const ledger = prizeLedger(plan, [
    score("1:A:B", 3, 1),
    score("1:A:C", 2, 3),
    score("2:A:B", 0, 3),
    // Still being played: nothing is paid for it yet.
    score("2:B:C", 2, 1),
  ])
  const [a, b, c] = ledger.teams
  assert.deepEqual(a!.byTable, [40 * million + 20 * million, 0])
  assert.deepEqual(b!.byTable, [10 * million, 80 * million])
  assert.deepEqual(c!.byTable, [30 * million, 0])
  assert.deepEqual([a!.won, a!.lost, b!.won, b!.lost], [1, 2, 1, 1])
  assert.deepEqual(
    ledger.tables.map(({ ended, paid }) => [ended, paid]),
    [
      [2, 100 * million],
      [1, 80 * million],
    ],
  )
  assert.equal(ledger.matches.least, 1 * 50 * million + 2 * 80 * million)
})

test("a score the plan contradicts or a draw pays nobody", () => {
  const plan = league(["A", "B"], aog)
  const ledger = prizeLedger(plan, [score("1:A:B", 3, 0, false), score("2:A:B", 2, 2)])
  assert.ok(ledger.teams.every((money) => money.total === 0))
  assert.equal(ledger.matches.paid, 0)
})

test("a stage's table without a leg pays in every leg, and a stage without a table pays nothing", () => {
  const plan = {
    ...league(
      ["A", "B"],
      [
        { stageCode: "GROUP", score: "3-0", amount: 7 },
        { stageCode: "GROUP", score: "0-3", amount: 1 },
      ],
    ),
  }
  plan.stages = [...plan.stages, stage("PLAYOFFS", "SINGLE_ELIMINATION", 1)]
  plan.matches = [...plan.matches, match("final", "A", "B", 1, "PLAYOFFS")]
  const ledger = prizeLedger(plan, [score("1:A:B", 3, 0), score("2:A:B", 0, 3), score("final", 3, 0)])
  assert.deepEqual(
    ledger.teams.map((money) => money.total),
    [8, 8],
  )
  assert.equal(ledger.tables[0]!.matches, 2)
})

test("a table whose scores split different amounts leaves the sum open until its matches are played", () => {
  const plan = league(
    ["A", "B"],
    [
      { stageCode: "GROUP", score: "3-0", amount: 50 },
      { stageCode: "GROUP", score: "3-2", amount: 30 },
      { stageCode: "GROUP", score: "2-3", amount: 30 },
      { place: "1", amount: 100 },
      { award: "MVP", amount: 5, each: "PLAYER" },
    ],
  )
  const open = prizeLedger(plan, [score("1:A:B", 3, 2)])
  assert.deepEqual(open.total, { least: 100 + 60, most: 100 + 60 + 60, whole: false })
  assert.deepEqual(open.awards, { total: 0, whole: false })
})
