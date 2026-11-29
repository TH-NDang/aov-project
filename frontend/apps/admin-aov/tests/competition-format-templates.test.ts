import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionStage, FormatStage, FormatTemplate } from "@aov/community-contracts"
import { formatStageLabel, formatStanding, standingOfUse } from "../src/features/competition/model/format-templates"
import { planWithCopy } from "../src/features/competition/model/copy-setup"
import type { CopyPart } from "../src/features/competition/model/copy-setup"
import { competition } from "./fixtures/competition-plan"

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
const template = (version: number): FormatTemplate => ({
  id: "f1",
  version,
  name: "AOG · 9 đội",
  stages: [league],
  createdAt: "2026-11-29T00:00:00Z",
  updatedAt: "2026-11-29T00:00:00Z",
  uses: [],
})
const stage = (more: Partial<CompetitionStage> = {}): CompetitionStage => ({
  ...league,
  name: "Mùa giải chính",
  sourceUrl: "",
  ...more,
})
const plan = (stages: CompetitionStage[], version = 0) => ({
  stages,
  formatTemplate: { id: "f1", version, name: "AOG · 9 đội" },
})

test("a stage reads as its format and series length, with the legs of a league", () => {
  assert.equal(formatStageLabel(league), "Vòng tròn 2 lượt · BO5")
  assert.equal(formatStageLabel({ format: "DOUBLE_ELIMINATION", legs: 1, bestOf: 7 }), "Nhánh thắng / thua · BO7")
})

test("a plan with the format's rules is the same whatever its stage names", () => {
  assert.equal(formatStanding(plan([stage()]), [template(0)])?.kind, "same")
  assert.equal(formatStanding({ stages: [stage()] }, [template(0)]), null)
})

test("rules of its own differ from the format, worded from the format's value to the plan's", () => {
  const standing = formatStanding(plan([stage({ bestOf: 3, legs: 1 })]), [template(0)])

  assert.deepEqual(standing?.kind === "differs" && standing.differences, [
    "Mùa giải chính: BO5 → BO3",
    "Mùa giải chính: 2 lượt → 1 lượt",
  ])
})

test("a format changed since the plan copied it says so, and a removed one too", () => {
  assert.equal(formatStanding(plan([stage({ bestOf: 3 })]), [template(1)])?.kind, "changed")
  assert.equal(formatStanding(plan([stage()]), [])?.kind, "removed")
  assert.equal(standingOfUse({ tournamentId: "t", templateVersion: 0, same: false }, template(1)), "changed")
  assert.equal(standingOfUse({ tournamentId: "t", templateVersion: 1, same: false }, template(1)), "differs")
})

test("copying stages from another tournament brings the format it remembers", () => {
  const empty = competition([]).plan
  const source = { ...empty, stages: [stage()], formatTemplate: { id: "f1", version: 2, name: "AOG · 9 đội" } }

  const copied = planWithCopy(empty, source, new Set<CopyPart>(["stages"]))

  assert.deepEqual(copied.formatTemplate, source.formatTemplate)
  assert.equal(planWithCopy(empty, source, new Set<CopyPart>(["info"])).formatTemplate, undefined)
})
