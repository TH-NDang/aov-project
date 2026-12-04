import assert from "node:assert/strict"
import { test } from "node:test"
import { matchCalendar } from "../src/lib/match-calendar.ts"
import { competition, stage, type TestMatch } from "./fixtures/competition.ts"

const venues = [
  {
    name: "Studio",
    city: "TP. Hồ Chí Minh",
    stageCode: "",
    country: "VN",
    startsOn: "2026-12-03",
    endsOn: "2026-12-20",
  },
  { name: "Arena", city: "Bangkok", stageCode: "", country: "TH", startsOn: "2026-12-26", endsOn: "2026-12-27" },
]
const matches: TestMatch[] = [
  { key: "s1", stageCode: "SW", scheduledAt: "2026-12-03T06:00:00Z" },
  { key: "s2", stageCode: "SW", scheduledAt: "2026-12-04T12:00:00Z" },
  { key: "s3", stageCode: "SW", day: "2026-12-05" },
  { key: "s4", stageCode: "SW", day: "2026-12-09" },
  { key: "p1", stageCode: "PO", day: "2026-12-19" },
  { key: "p2", stageCode: "PO", day: "2026-12-20" },
  { key: "p3", stageCode: "PO", day: "2026-12-26" },
  { key: "p4", stageCode: "PO", scheduledAt: "2026-12-27T11:00:00Z" },
]

const calendar = () =>
  matchCalendar(
    competition(matches, {
      stages: [stage("SW", { format: "CUSTOM" }), stage("PO")],
      tournament: { startsOn: "2026-12-03", endsOn: "2026-12-27" },
      plan: { venues },
    }),
  )!

test("days in a row of one stage at one place make a run; a rest day or a new place starts another", () => {
  assert.deepEqual(
    calendar().runs.map(({ stageCode, start, end, venue }) => [stageCode, start, end, venue?.country]),
    [
      ["SW", "2026-12-03", "2026-12-05", "VN"],
      ["SW", "2026-12-09", "2026-12-09", "VN"],
      ["PO", "2026-12-19", "2026-12-20", "VN"],
      ["PO", "2026-12-26", "2026-12-27", "TH"],
    ],
  )
})

test("a month is laid out in weeks from Monday, each run a band across the days it covers", () => {
  const [december] = calendar().months
  assert.equal(december!.month, "2026-12")
  assert.equal(december!.weeks[0]!.days[0]!.day, "2026-11-30")
  assert.equal(december!.weeks[0]!.days[0]!.inMonth, false)
  assert.deepEqual(december!.weeks[0]!.bands, [{ run: 0, from: 3, to: 5, first: true }])
  assert.deepEqual(
    december!.weeks.map(({ days }) => days[0]!.day),
    ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"],
  )
  assert.equal(december!.weeks[0]!.days[3]!.matches, 1)
})
