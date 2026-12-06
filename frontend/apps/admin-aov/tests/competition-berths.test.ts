import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionPlan, DocumentView, TeamContent } from "@aov/community-contracts"
import { berthsIssue, berthSources, fillBerth } from "../src/features/competition/workspace/qualification-model"
import { initialRegistryValues } from "../src/features/tournaments/model/registry-form-model"

const league = "aog-winter-2026"
const swiss = { code: "SWISS", name: "Vòng Thụy Sĩ", format: "CUSTOM", bestOf: 3 } as CompetitionPlan["stages"][number]
const placements = [
  { place: "1", teamId: "first", teamName: "First" },
  { place: "2", teamId: "second", teamName: "Second" },
  { place: "3", teamName: "Not registered" },
  { place: "5-6", teamId: "fifth", teamName: "Fifth" },
]

test("a berth takes the teams its source placed in its range and keeps those already entered", () => {
  const plan = {
    entrants: [{ teamId: "second", status: "INVITED", note: "" }],
    stages: [{ ...swiss, teamIds: ["other"] }],
  }

  const fill = fillBerth(plan, { tournamentId: league, place: 1, placeTo: 4, stageCode: "SWISS" }, placements)

  assert.deepEqual(
    fill.added.map((team) => team.id),
    ["first"],
  )
  assert.equal(fill.linked, 1)
  assert.equal(fill.missing, 2)
  assert.deepEqual(fill.entrants.find((entry) => entry.teamId === "first")?.source, {
    tournamentId: league,
    place: 1,
    placeTo: null,
  })
  assert.equal(fill.entrants.find((entry) => entry.teamId === "second")?.status, "INVITED")
  assert.deepEqual(fill.stages[0]?.teamIds, ["other", "first"])
})

test("a shared place goes to the berth that covers it whole", () => {
  const fill = fillBerth({ entrants: [], stages: [swiss] }, { tournamentId: league, place: 5, placeTo: 6 }, placements)

  assert.deepEqual(fill.entrants[0]?.source, { tournamentId: league, place: 5, placeTo: 6 })
  assert.equal(fill.missing, 0)
})

test("berths need a source, places from one and no shared place within one source", () => {
  assert.equal(
    berthsIssue([
      { tournamentId: league, place: 1, placeTo: 4 },
      { tournamentId: "rpl", place: 1 },
    ]),
    null,
  )
  assert.match(berthsIssue([{ tournamentId: "", place: 1 }]) ?? "", /giải nguồn/)
  assert.match(berthsIssue([{ tournamentId: league, place: 3, placeTo: 2 }]) ?? "", /hạng cuối/i)
  assert.match(
    berthsIssue([
      { tournamentId: league, place: 1, placeTo: 4 },
      { tournamentId: league, place: 4, placeTo: 6 },
    ]) ?? "",
    /trùng hạng/,
  )
  assert.deepEqual(
    berthSources([
      { tournamentId: league, place: 1 },
      { tournamentId: "rpl", place: 1 },
      { tournamentId: league, place: 5 },
    ]),
    [league, "rpl"],
  )
})

test("a team's region starts unset while a new tournament starts in the Vietnamese market", () => {
  const team: DocumentView<TeamContent> = {
    id: "team",
    version: 1,
    createdAt: "",
    updatedAt: "",
    missingFields: [],
    content: { code: "team", name: "Team" },
  }

  assert.equal(initialRegistryValues(team, "teams").region, undefined)
  assert.equal(initialRegistryValues(undefined, "tournaments").region, "VN")
})
