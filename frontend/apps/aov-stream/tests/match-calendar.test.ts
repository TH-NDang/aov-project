import assert from "node:assert/strict"
import { test } from "node:test"
import { matchCalendar, playStretches } from "../src/lib/match-calendar.ts"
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

test("each day with matches counts them and names its run", () => {
  assert.deepEqual(
    calendar().days.map(({ day, matches, run }) => [day.slice(8), matches, run]),
    [
      ["03", 1, 0],
      ["04", 1, 0],
      ["05", 1, 0],
      ["09", 1, 1],
      ["19", 1, 2],
      ["20", 1, 2],
      ["26", 1, 3],
      ["27", 1, 3],
    ],
  )
})

test("play days split into stretches at each rest day, across a month too", () => {
  const days = ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-03", "2026-12-04"].map((day) => ({ day }))
  assert.deepEqual(
    playStretches(days).map((stretch) => stretch.map(({ day }) => day.slice(8))),
    [
      ["29", "30", "01"],
      ["03", "04"],
    ],
  )
})
