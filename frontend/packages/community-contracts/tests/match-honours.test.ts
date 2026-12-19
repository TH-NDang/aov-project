import assert from "node:assert/strict"
import { test } from "node:test"
import type { BracketResult } from "../src/bracket-results.ts"
import type { CompetitionPlan, CompetitionStage, PlannedMatch } from "../src/competition.ts"
import { finalMatchKey, honourWords, matchHonour, playedOrder } from "../src/match-honours.ts"
import {
  doubleElimination,
  english,
  game,
  knockout,
  linked,
  seed,
  unscoredQualifier,
  vietnamese,
} from "./fixtures/bracket.ts"

const stage = (code: string, format: string) => ({ code, format }) as CompetitionStage

/** A plan of one league stage before a bracket, as the results of the bracket's matches say it went. */
function plan(results: BracketResult[], format = "DOUBLE_ELIMINATION") {
  const league: PlannedMatch = {
    key: "L1",
    stageCode: "LEAGUE",
    round: 1,
    bestOf: 3,
    a: { type: "TEAM", teamId: "a" },
    b: { type: "TEAM", teamId: "b" },
    scheduledAt: "2026-06-01T00:00:00Z",
  }
  const matches = [league, ...results.map(({ match }) => ({ ...match, scheduledAt: "2026-06-06T00:00:00Z" }))]
  const read = new Map(results.map((result) => [result.match.key, result]))
  return {
    plan: { stages: [stage("PLAYOFF", format), stage("LEAGUE", "ROUND_ROBIN")], matches } as CompetitionPlan,
    result: (match: PlannedMatch): BracketResult =>
      read.get(match.key) ?? { match, teamA: null, teamB: null, winner: null, loser: null },
  }
}

test("stages follow their earliest dated match, and stages without dates keep the plan's order after them", () => {
  const at = (key: string, stageCode: string, scheduledAt?: string) =>
    ({ key, stageCode, round: 1, bestOf: 5, a: { type: "TBD" }, b: { type: "TBD" }, scheduledAt }) as PlannedMatch
  const order = playedOrder(
    [{ code: "playoffs" }, { code: "round-4" }, { code: "later" }, { code: "rounds-1-3" }, { code: "draft" }],
    [
      at("p1", "playoffs", "2026-11-08T10:00:00+07:00"),
      at("r4", "round-4", "2026-10-19T10:00:00+07:00"),
      at("r1", "rounds-1-3", "2026-09-28T10:00:00+07:00"),
      at("r1b", "rounds-1-3", "2026-10-05T10:00:00+07:00"),
      at("x", "later"),
    ],
  )

  assert.deepEqual(
    order.map((item) => item.code),
    ["rounds-1-3", "round-4", "playoffs", "later", "draft"],
  )
})

test("the final of a competition is the grand final of the bracket played last", () => {
  const { plan: played, result } = plan(doubleElimination)

  assert.equal(finalMatchKey(played, result), "GF")
})

test("an imported bracket that links nothing finds its final from the teams' ways through it", () => {
  const { plan: played, result } = plan(knockout, "SINGLE_ELIMINATION")

  assert.equal(finalMatchKey(played, result), "F")
})

test("a final not played yet is the final as soon as the plan links it", () => {
  const unplayed = [
    linked("SF1", 1, seed(1), seed(4)),
    linked("SF2", 1, seed(2), seed(3)),
    linked("F", 2, { type: "WINNER", matchKey: "SF1" }, { type: "WINNER", matchKey: "SF2" }),
  ]
  const { plan: played, result } = plan(unplayed, "SINGLE_ELIMINATION")

  assert.equal(finalMatchKey(played, result), "F")
})

test("the match for third place is no final", () => {
  const withThird = [
    game("SF1", 1, "a 3-1 b"),
    game("SF2", 1, "c 3-2 d"),
    game("F", 2, "a 4-1 c"),
    game("T", 2, "b 3-0 d"),
  ]
  const { plan: played, result } = plan(withThird, "SINGLE_ELIMINATION")

  assert.equal(finalMatchKey(played, result), "F")
})

test("a competition that ends in a league has no final", () => {
  const { plan: played, result } = plan(knockout, "SINGLE_ELIMINATION")
  const leagueLast = {
    ...played,
    matches: played.matches.map((match) =>
      match.stageCode === "LEAGUE" ? { ...match, scheduledAt: "2026-07-01T00:00:00Z" } : match,
    ),
  }

  assert.equal(finalMatchKey(leagueLast, result), null)
})

test("a qualifier that sends several teams on has no final", () => {
  const { plan: played, result } = plan(unscoredQualifier)

  assert.equal(finalMatchKey(played, result), null)
})

test("the best player of the final is its Finals MVP, of any other match its Player of the Match", () => {
  assert.deepEqual(
    [matchHonour("GF", "GF", "CUP"), matchHonour("UF", "GF", "CUP"), matchHonour("GF", null, "CUP")],
    ["FMVP", "POTM", "POTM"],
  )
})

test("a show match names no Finals MVP", () => {
  assert.equal(matchHonour("SM", "SM", "SHOWMATCH"), "POTM")
})

test("an honour says what its short form stands for in either language", () => {
  assert.equal(honourWords("POTM", vietnamese).long, "Player of the Match")
  assert.equal(honourWords("FMVP", english).long, "Finals MVP")
  assert.match(honourWords("FMVP", vietnamese).more, /chung kết/)
})
