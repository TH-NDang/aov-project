import assert from "node:assert/strict"
import test from "node:test"
import type { QualificationLinks } from "../src/competition.ts"
import { onwardFromPlace, onwardOfTeam, placeRange, regionOfCountry, representedRegion } from "../src/qualification.ts"

const aogWinter = "aog-winter"
const wildcard = "aic-wildcard"
const links: QualificationLinks = {
  sources: {
    [aogWinter]: {
      id: aogWinter,
      name: "ĐTDV Mùa Đông 2026",
      published: true,
      circuit: { id: "aog", code: "aog", name: "Arena of Glory", published: true, region: "VN" },
    },
    [wildcard]: { id: wildcard, name: "AIC 2026 Wildcard", published: true, circuit: null },
  },
  onward: [
    {
      competition: { id: wildcard, name: "AIC 2026 Wildcard", published: true },
      berths: [{ tournamentId: aogWinter, place: 5, placeTo: 6 }],
      stages: {},
      teams: [{ teamId: "team-5", place: 5 }],
    },
    {
      competition: { id: "aic", name: "AIC 2026", published: true },
      berths: [{ tournamentId: aogWinter, place: 1, placeTo: 4, stageCode: "SWISS" }],
      stages: { SWISS: "Vòng Thụy Sĩ" },
      teams: [
        { teamId: "team-1", place: 1 },
        { teamId: "team-2", place: 2 },
      ],
    },
  ],
}

test("a place reads as one place or a range", () => {
  assert.equal(placeRange(1), "1")
  assert.equal(placeRange(5, 6), "5-6")
  assert.equal(placeRange(3, 3), "3")
})

test("a country belongs to the region whose league it plays in", () => {
  assert.equal(regionOfCountry("vn"), "VN")
  assert.equal(regionOfCountry("TW/HK/MO"), "TW")
  assert.equal(regionOfCountry("PH"), "MSP")
  assert.equal(regionOfCountry("GLOBAL"), null)
  assert.equal(regionOfCountry(""), null)
})

test("a finishing place goes on to the competitions whose berths take it", () => {
  assert.deepEqual(
    onwardFromPlace(links, 2).map(({ onward }) => onward.competition.name),
    ["AIC 2026"],
  )
  assert.deepEqual(
    onwardFromPlace(links, 6).map(({ onward }) => onward.competition.name),
    ["AIC 2026 Wildcard"],
  )
  assert.deepEqual(onwardFromPlace(links, 7), [])
  assert.deepEqual(onwardFromPlace(null, 1), [])
})

test("a team goes on with the place it came with", () => {
  assert.deepEqual(
    onwardOfTeam(links, "team-2").map(({ onward, seat }) => [onward.competition.name, seat.place]),
    [["AIC 2026", 2]],
  )
})

test("a team represents its league's region, or its own when it came through an international round", () => {
  const fromLeague = { teamId: "a", status: "QUALIFIED", note: "", source: { tournamentId: aogWinter, place: 1 } }
  const fromWildcard = { teamId: "b", status: "QUALIFIED", note: "", source: { tournamentId: wildcard, place: 1 } }
  const invited = { teamId: "c", status: "INVITED", note: "" }

  assert.equal(representedRegion(fromLeague, { region: "TH" }, links), "VN")
  assert.equal(representedRegion(fromWildcard, { region: "TW" }, links), "TW")
  assert.equal(representedRegion(invited, { region: "ID" }, links), "ID")
  assert.equal(representedRegion(invited, null, links), null)
})
