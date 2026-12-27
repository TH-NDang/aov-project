import assert from "node:assert/strict"
import { test } from "node:test"
import { searchTournaments } from "../src/features/tournaments/model/tournament-search"
import { tournamentRow } from "./fixtures/tournament-list-data"

const entries = [
  tournamentRow("apl26", "Arena of Valor Premier League 2026", { region: "TH", year: 2026, tier: "S" }),
  tournamentRow("dtdv", "Đấu Trường Danh Vọng Mùa Đông 2026", { startsOn: "2026-08-01", tier: "A" }),
  tournamentRow("rpl", "RoV Pro League Summer", { region: "TH", year: 2025, status: "UPCOMING" }),
]
const circuits = new Map([["dtdv", { name: "Arena of Glory" }]])
const parts = new Map([["apl26", [tournamentRow("w", "APL 2026 - Wildcard", { parentTournamentId: "apl26" })]]])
const found = (text: string) => searchTournaments(entries, text, { circuits, parts }).map((entry) => entry.id)

test("one field finds a tournament by its name, region, year, circuit, status or a part of it", () => {
  assert.deepEqual(found("dau truong"), ["dtdv"], "without its accents")
  assert.deepEqual(found("thái lan"), ["apl26", "rpl"])
  assert.deepEqual(found("glory"), ["dtdv"])
  assert.deepEqual(found("sắp diễn ra"), ["rpl"])
  assert.deepEqual(found("wildcard"), ["apl26"])
})

test("every word of a search narrows it, and the year is read from the dates where the record has none", () => {
  assert.deepEqual(found("2026"), ["apl26", "dtdv"])
  assert.deepEqual(found("thái lan 2025"), ["rpl"])
  assert.deepEqual(found("glory 2025"), [])
})

test("an empty search leaves every tournament in its order", () => {
  assert.deepEqual(found("  "), ["apl26", "dtdv", "rpl"])
})
