import assert from "node:assert/strict"
import { test } from "node:test"
import { coverageOf, shareOf } from "../src/features/tournaments/model/recording-coverage"
import { matrixRows, matrixYears } from "../src/features/tournaments/model/season-matrix"
import { seasonLabel } from "../src/features/tournaments/model/season-name"
import { withWork, workCounts } from "../src/features/tournaments/model/tournament-work"
import { recordingCounts, tournamentRow } from "./fixtures/tournament-list-data"

const counts = (values: Parameters<typeof recordingCounts>[1]) => recordingCounts("cup", values)

test("a part reads 100% only when no game lacks it, and 0% only when no game has it", () => {
  const { shares } = coverageOf({ year: 2026 }, counts({ games: 1000, picks: 1000, players: 999, mvp: 1 }))
  assert.equal(shares.picks, 100)
  assert.equal(shares.players, 99)
  assert.equal(shares.mvp, 1)
  assert.equal(shares.items, 0)
})

test("games only the score of a match tells of count as not recorded", () => {
  const coverage = coverageOf({ year: 2026 }, counts({ games: 6, missing: 2, picks: 6 }))
  assert.equal(coverage.shares.picks, 75)
})

test("a tournament from before 2021 is not measured by what its games never record", () => {
  const coverage = coverageOf({ year: 2019 }, counts({ games: 4, result: 4, picks: 4, players: 4, mvp: 4 }))
  assert.equal(coverage.whole, 100)
  assert.equal(coverage.shares.spells, null)
  assert.equal(coverage.shares.items, null)
})

test("a part is measured against what the games are due of it", () => {
  const due = { picks: 1, players: 0, spells: 0, enchantments: 0, arcana: 0, items: 0 }
  const coverage = coverageOf({ year: 2022 }, counts({ games: 4, result: 4, mvp: 4, picks: 1, due }))
  assert.equal(coverage.whole, 100)
  assert.equal(coverage.shares.picks, 100)
  assert.equal(coverage.shares.players, null)
})

test("every seat a game holds counts toward its part", () => {
  const coverage = coverageOf({ year: 2026 }, counts({ games: 2, players: 1.5, result: 1.5 }))
  assert.equal(coverage.shares.players, 75)
  assert.equal(coverage.shares.result, 75)
})

test("the whole is the mean of the parts the games are due", () => {
  const all = { result: 8, picks: 8, players: 8, mvp: 8, spells: 8, enchantments: 8, items: 8, arcana: 8 }
  assert.equal(shareOf(coverageOf({ year: 2026 }, counts({ games: 8, ...all })), "ALL"), 100)
  assert.equal(shareOf(coverageOf({ year: 2026 }, counts({ games: 8, ...all, items: 0 })), "ALL"), 88)
})

test("a tournament before 2026 is not measured by its arcana, even where some are recorded", () => {
  const all = { result: 8, picks: 8, players: 8, mvp: 8, spells: 8, enchantments: 8, items: 8 }
  const coverage = coverageOf({ year: 2025 }, counts({ games: 8, ...all, arcana: 1 }))
  assert.equal(coverage.shares.arcana, null)
  assert.equal(coverage.whole, 100)
})

test("a tournament whose broadcasts never showed the arcana is not measured by them", () => {
  const all = { result: 8, picks: 8, players: 8, mvp: 8, spells: 8, enchantments: 8, items: 8 }
  const coverage = coverageOf({ year: 2026 }, counts({ games: 8, ...all, due: { arcana: 0 } }))
  assert.equal(coverage.shares.arcana, null)
  assert.equal(coverage.whole, 100)
})

test("a tournament without games has nothing to measure", () => {
  const coverage = coverageOf({ year: 2026 })
  assert.equal(coverage.whole, null)
  assert.equal(shareOf(coverage, "picks"), null)
})

test("a season is labelled by what sets it apart within its year", () => {
  assert.equal(seasonLabel("Đấu Trường Danh Vọng Mùa Đông 2026", 2026), "Đông")
  assert.equal(seasonLabel("RoV Pro League 2026 Summer", 2026), "Hè")
  assert.equal(seasonLabel("RoV Pro League Season 4", 2019), "Mùa 4")
  assert.equal(seasonLabel("Series B Mùa Xuân 2022 - Vòng loại Hà Nội", 2022), "Vòng loại Hà Nội")
  assert.equal(seasonLabel("Vòng thăng hạng Mùa Đông 2023", 2024), "Đông 2023", "the year of its name is another one")
  assert.equal(seasonLabel("Arena of Valor World Cup 2022", 2022), "")
})

test("the seasons have a line for each circuit and for each tournament of none", () => {
  const entries = [
    tournamentRow("a1", "A 2026", { year: 2026 }),
    tournamentRow("alone", "Friendly Cup", { startsOn: "2024-05-01" }),
    tournamentRow("a2", "A 2025", { year: 2025, region: "TH" }),
    tournamentRow("undated", "Unknown Cup"),
  ]
  const circuit = { id: "a", name: "Circuit A" }
  const rows = matrixRows(
    entries,
    new Map([
      ["a1", circuit],
      ["a2", circuit],
    ]),
  )
  assert.deepEqual(
    rows.map((row) => [row.name, row.region, row.entries.map((entry) => entry.id)]),
    [
      ["Circuit A", null, ["a1", "a2"]],
      ["Friendly Cup", "VN", ["alone"]],
      ["Unknown Cup", "VN", ["undated"]],
    ],
  )
  assert.deepEqual(matrixYears(entries), [2026, 2025, 2024, null])
})

test("tournaments are told apart by the work they still want", () => {
  const entries = [tournamentRow("a", "A"), tournamentRow("b", "B"), tournamentRow("c", "C")]
  const sources = {
    coverage: new Map([["a", coverageOf({ year: 2026 }, counts({ games: 2, changed: 1 }))]]),
    published: new Set(["a"]),
  }
  assert.deepEqual(workCounts(entries, sources), { CHANGED: 1, MISSING: 0, CONFLICT: 0, DRAFT: 2 })
  assert.deepEqual(
    withWork(entries, "DRAFT", sources).map((entry) => entry.id),
    ["b", "c"],
  )
})
