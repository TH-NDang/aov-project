import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView, TournamentContent } from "@aov/community-contracts"
import {
  competitionRegionName,
  passesFilter,
  regionOptions,
  type DirectoryFilter,
} from "../src/lib/competition-filters.ts"

const view = (tournament: Partial<TournamentContent>, circuit = "") =>
  ({
    id: tournament.code,
    content: {
      tournament: { code: "x", name: "X", region: "VN", status: "FINISHED", ...tournament },
      plan: { circuit, organizer: "", timezone: "Asia/Ho_Chi_Minh" },
    },
  }) as unknown as CompetitionView

const none: DirectoryFilter = { region: "all", search: "" }

const aog = view({ code: "aog", name: "Đấu Trường Danh Vọng", region: "VN", year: 2026 }, "AOG")
const aogBefore = view({ code: "aog-2025", name: "Đấu Trường Danh Vọng", region: "VN", year: 2025 }, "AOG")
const rpl = view({ code: "rpl", name: "RoV Pro League", region: "TH", year: 2025 })
const world = view({ code: "awc", name: "World Cup", region: undefined, year: undefined })
const items = [aog, aogBefore, rpl, world]

test("the region and the search combine", () => {
  const shown = items.filter((item) => passesFilter(item, { region: "VN", search: "danh vong" }))
  assert.deepEqual(
    shown.map((item) => item.id),
    ["aog", "aog-2025"],
  )
  assert.ok(!passesFilter(rpl, { region: "VN", search: "rov" }))
})

test("a competition without a region passes only while that filter is off", () => {
  assert.ok(passesFilter(world, none))
  assert.ok(!passesFilter(world, { ...none, region: "VN" }))
})

test("the search reads the circuit as well as the name, without accents", () => {
  assert.ok(passesFilter(aog, { ...none, search: "dau truong" }))
  assert.ok(passesFilter(aog, { ...none, search: "aog" }))
  assert.ok(!passesFilter(rpl, { ...none, search: "aog" }))
})

test("each region counts what the search finds there, whichever is chosen", () => {
  const regions = regionOptions(items, { region: "TH", search: "" }, (a, b) => b[1] - a[1])
  assert.deepEqual(regions, [
    ["VN", 2],
    ["TH", 1],
  ])
})

test("the region in use stays in the list when nothing matches it", () => {
  const regions = regionOptions(items, { region: "TH", search: "danh vong" }, (a, b) => b[1] - a[1])
  assert.deepEqual(regions, [
    ["VN", 2],
    ["TH", 0],
  ])
})

test("regions read as names: a market, an area or a country", () => {
  assert.equal(competitionRegionName("VN", "vi-VN"), "Việt Nam")
  assert.equal(competitionRegionName("SEA", "vi-VN"), "Đông Nam Á")
  assert.equal(competitionRegionName("SEA", "en-US"), "Southeast Asia")
  assert.equal(competitionRegionName("KR", "en-US"), "South Korea")
})
