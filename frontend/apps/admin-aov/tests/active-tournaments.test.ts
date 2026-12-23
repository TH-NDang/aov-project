import assert from "node:assert/strict"
import { test } from "node:test"
import { activeTournaments, contradictedTournaments } from "../src/features/tournaments/model/active-tournaments"
import { championName } from "../src/features/tournaments/model/tournament-status"
import { tournamentRow } from "./fixtures/tournament-list-data"

const NOW = new Date("2026-11-24T05:00:00Z")
const ids = (entries: { id: string }[]) => entries.map((entry) => entry.id)

const rows = [
  tournamentRow("later", "Later", { status: "UPCOMING", startsOn: "2026-12-20" }),
  tournamentRow("soon", "Soon", { status: "UPCOMING", startsOn: "2026-12-03" }),
  tournamentRow("past", "Past", { status: "UPCOMING", startsOn: "2026-11-08", endsOn: "2026-11-08" }),
  tournamentRow("on", "On", { status: "ONGOING", startsOn: "2026-11-20", endsOn: "2026-11-30" }),
  tournamentRow("over", "Over", { status: "ONGOING", startsOn: "2026-11-10", endsOn: "2026-11-20" }),
  tournamentRow("undated", "Undated", { status: "ANNOUNCED" }),
  tournamentRow("done", "Done", { status: "FINISHED" }),
]

test("what is on comes before what is coming up, soonest first, and a past event is neither", () => {
  assert.deepEqual(ids(activeTournaments(rows, NOW)), ["on", "soon", "later", "undated"])
})

test("the tournaments their own dates contradict are told apart, the latest first", () => {
  assert.deepEqual(ids(contradictedTournaments(rows, NOW)), ["over", "past"])
})

test("a champion is read from the final table, or from the result where there is none", () => {
  const result = { winnerName: "MAD Team" } as NonNullable<Parameters<typeof championName>[0]["result"]>
  assert.equal(championName({ placements: [{ place: "1", teamName: "FPT" }], result }), "FPT")
  assert.equal(championName({ result }), "MAD Team")
  assert.equal(championName({}), null)
})
