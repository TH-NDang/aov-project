import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionStage, PlannedMatch } from "../src/competition.ts"
import {
  formatDifferences,
  formatStageOf,
  sameAsFormat,
  stagesByFormat,
  type FormatStage,
} from "../src/format-templates.ts"

const league: FormatStage = {
  code: "GROUP",
  name: "Vòng bảng",
  format: "ROUND_ROBIN",
  bestOf: 5,
  legs: 2,
  winPoints: 1,
  lossPoints: 0,
  advance: 6,
  tieBreakers: ["GAME_DIFF", "GAME_WINS"],
  draftRule: "GLOBAL",
  sideSelection: null,
  rulesNote: null,
}
const playoffs: FormatStage = {
  ...league,
  code: "PLAYOFF",
  name: "Playoffs",
  format: "DOUBLE_ELIMINATION",
  bestOf: 7,
  legs: 1,
  advance: 1,
  tieBreakers: [],
}
const stage = (rules: FormatStage, more: Partial<CompetitionStage> = {}): CompetitionStage => ({
  ...rules,
  sourceUrl: "https://example.com/rules",
  patches: [{ label: "1.60", releasedOn: "2026-09-01" }],
  teamIds: ["a", "b"],
  ...more,
})
const played = { key: "m1", stageCode: "VONG_BANG", round: 1, bestOf: 5 } as PlannedMatch

test("a tournament stage carries its format's rules whatever its name, teams, updates and source", () => {
  const own = stage(league, { code: "VONG_BANG", name: "Mùa giải chính", rulesNote: "  ", draftRule: undefined })

  assert.equal(sameAsFormat([{ ...league, draftRule: null }], [own]), true)
  assert.deepEqual(formatStageOf(own).rulesNote, null)
})

test("each differing rule is named with the format's value and the tournament's", () => {
  const differences = formatDifferences(
    [league, playoffs],
    [stage(league, { bestOf: 3 }), stage(playoffs, { legs: 1, draftRule: "STANDARD" })],
  )

  assert.deepEqual(differences, [
    { stage: 0, key: "bestOf", template: 5, plan: 3 },
    { stage: 1, key: "draftRule", template: "GLOBAL", plan: "STANDARD" },
  ])
  assert.deepEqual(formatDifferences([league, playoffs], [stage(league)]), [
    { stage: 1, key: "stages", template: 2, plan: 1 },
  ])
})

test("a plan without matches takes the format's stages and keeps what each stage of its own holds", () => {
  const stages = stagesByFormat([league, playoffs], {
    sourceUrl: "https://example.com/plan",
    matches: [],
    stages: [stage(league, { bestOf: 3 })],
  })!

  assert.deepEqual(
    stages.map((row) => [row.code, row.bestOf, row.sourceUrl, row.teamIds?.length, row.patches?.length]),
    [
      ["GROUP", 5, "https://example.com/rules", 2, 1],
      ["PLAYOFF", 7, "https://example.com/plan", 0, 0],
    ],
  )
})

test("a plan with matches keeps its stage codes and names and takes only a format of as many stages", () => {
  const plan = {
    sourceUrl: "",
    matches: [played],
    stages: [stage(league, { code: "VONG_BANG", name: "Mùa giải chính", legs: 1 })],
  }

  const [only] = stagesByFormat([league], plan)!

  assert.deepEqual([only!.code, only!.name, only!.legs], ["VONG_BANG", "Mùa giải chính", 2])
  assert.equal(stagesByFormat([league, playoffs], plan), null)
})
