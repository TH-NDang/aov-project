import assert from "node:assert/strict"
import { test } from "node:test"
import { OTHER_GAME_EVENTS } from "@aov/community-contracts/other-games"
import { comingMonths, shortStart } from "../src/features/tournaments/model/coming-months"
import { matrixGroups, matrixRows, seasonsOf } from "../src/features/tournaments/model/season-matrix"
import { tournamentRow } from "./fixtures/tournament-list-data"

test("what is still to come stands by the month it begins in, the higher tier first", () => {
  const months = comingMonths([
    tournamentRow("undated", "Undated"),
    tournamentRow("women", "Women", { expectedFrom: "2027-09", expectedUntil: "2027-11", tier: "C" }),
    tournamentRow("tw", "TW", { expectedFrom: "2027-02", tier: "A", region: "TW" }),
    tournamentRow("world", "World", { expectedFrom: "2027-09", tier: "S", region: "GLOBAL" }),
    tournamentRow("vn", "VN", { startsOn: "2027-02-20", tier: "A" }),
  ])
  assert.deepEqual(
    months.map(({ month, entries }) => [month, entries.map((entry) => entry.id)]),
    [
      ["2027-02", ["vn", "tw"]],
      ["2027-09", ["world", "women"]],
      [null, ["undated"]],
    ],
  )
})

test("a tournament of another game stands in its month after every one of the site's own", () => {
  const months = comingMonths(
    [
      tournamentRow("cup", "Cup", { expectedFrom: "2027-07", tier: "C" }),
      tournamentRow("league", "League", { expectedFrom: "2027-07", tier: "A", region: "VN" }),
    ],
    OTHER_GAME_EVENTS,
  )
  assert.deepEqual(
    months.map(({ month, entries }) => [month, entries.map((entry) => entry.id)]),
    [
      ["2027-01", ["kws-4"]],
      ["2027-07", ["league", "cup", "kwc-2027"]],
      ["2027-12", ["kic-2027"]],
    ],
  )
})

test("a cell tells the day a tournament begins on, or only its month while no day is set", () => {
  const start = (content: Parameters<typeof tournamentRow>[2]) => shortStart(tournamentRow("a", "A", content).content)
  assert.equal(start({ startsOn: "2027-02-20" }), "20/2")
  assert.equal(start({ expectedFrom: "2027-02", expectedUntil: "2027-04" }), "T2")
  assert.equal(start({}), null)
})

test("circuits stand by region, those played between regions first", () => {
  const rows = matrixRows(
    [
      tournamentRow("vn", "League", { region: "VN" }),
      tournamentRow("th", "Thai League", { region: "TH" }),
      tournamentRow("vn-women", "Women's League", { region: "VN" }),
      tournamentRow("games", "Regional Games", { region: "SEA" }),
    ],
    new Map(),
  )
  assert.deepEqual(
    matrixGroups(rows).map(({ region, rows }) => [region, rows.map((row) => row.key)]),
    [
      [null, ["games"]],
      ["VN", ["vn", "vn-women"]],
      ["TH", ["th"]],
    ],
  )
})

test("the seasons of a year read the latest first, also while they are still to come", () => {
  const circuit = { id: "c", name: "League" }
  const entries = [
    tournamentRow("spring", "Spring", { year: 2027, expectedFrom: "2027-02" }),
    tournamentRow("winter", "Winter", { year: 2027, expectedFrom: "2027-08" }),
    tournamentRow("before", "Before", { year: 2026, startsOn: "2026-08-01" }),
  ]
  const [row] = matrixRows(entries, new Map(entries.map((entry) => [entry.id, circuit])))
  assert.deepEqual(
    seasonsOf(row!, 2027).map((entry) => entry.id),
    ["winter", "spring"],
  )
})
