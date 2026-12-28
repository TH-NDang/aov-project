import assert from "node:assert/strict"
import { test } from "node:test"
import type { CompetitionView, ReferenceName } from "@aov/community-contracts"
import { circuitOfRegion, circuitSeasons, seasonsByYear } from "../src/lib/region-circuit.ts"

const names: ReferenceName[] = [
  { id: "aog", kind: "CIRCUIT", name: "Đấu Trường Danh Vọng", shortName: "AOG", path: "/pages/dau-truong-danh-vong" },
  { id: "rpl", kind: "CIRCUIT", name: "RoV Pro League", shortName: "RPL", path: "/pages/rov-pro-league-2" },
  { id: "team", kind: "TEAM", name: "GCS", path: "/teams/team" },
  { id: "gcs", kind: "CIRCUIT", name: "Garena Challenger Series", aliases: ["GCS"], path: "/pages/gcs" },
]

test("a region is the circuit it is named after, by short name, name or other name", () => {
  assert.equal(circuitOfRegion(names, "AOG")?.id, "aog")
  assert.equal(circuitOfRegion(names, " rpl ")?.id, "rpl")
  assert.equal(circuitOfRegion(names, "dau truong danh vong")?.id, "aog", "tone marks and case aside")
  assert.equal(circuitOfRegion(names, "GCS")?.id, "gcs", "a team of that name is not a circuit")
  assert.equal(circuitOfRegion(names, "Wildcard"), undefined)
  assert.equal(circuitOfRegion(undefined, "AOG"), undefined)
})

const season = (id: string, startsOn: string, endsOn: string, extra: object = {}) =>
  ({
    id,
    content: { tournament: { name: id, startsOn, endsOn, ...extra }, plan: { matches: [], stages: [] } },
  }) as unknown as CompetitionView

const NOW = Date.parse("2026-12-05T02:00:00Z")

test("a circuit lists its next season, then those that have begun, never a qualifier or the one being read", () => {
  const seasons = [
    season("spring", "2026-02-28", "2026-05-10"),
    season("later", "2027-08-01", "2027-10-01"),
    season("winter", "2026-08-29", "2026-11-07"),
    season("next", "2027-02-27", "2027-05-09"),
    season("winter-qualifier", "2026-09-01", "2026-09-05", { parentTournamentId: "winter" }),
    season("called-off", "2026-06-01", "2026-06-05", { status: "CANCELLED" }),
  ]
  const listed = (except?: string) => circuitSeasons(seasons, except, NOW).map(({ view }) => view.id)

  assert.deepEqual(listed(), ["next", "winter", "spring"])
  assert.deepEqual(listed("winter"), ["next", "spring"])
  assert.deepEqual(listed("next"), ["later", "winter", "spring"])
  assert.deepEqual(circuitSeasons([], undefined, NOW), [])
})

test("the seasons of a circuit stand by year, the newest first, in the year they are named for", () => {
  const seasons = [
    season("spring-26", "2026-02-28", "2026-05-10"),
    season("winter-25", "2025-08-29", "2025-11-07"),
    season("winter-26", "2026-08-29", "2026-11-07"),
    season("next", "2027-02-27", "2027-05-09"),
    season("late", "2025-01-04", "2025-01-20", { year: 2024 }),
  ]
  const years = seasonsByYear(circuitSeasons(seasons, undefined, NOW))

  assert.deepEqual(
    years.map(({ year, seasons }) => [year, ...seasons.map(({ view }) => view.id)]),
    [
      [2027, "next"],
      [2026, "winter-26", "spring-26"],
      [2025, "winter-25"],
      [2024, "late"],
    ],
  )
  assert.deepEqual(seasonsByYear([]), [])
})
