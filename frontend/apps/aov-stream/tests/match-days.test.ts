import assert from "node:assert/strict"
import { test } from "node:test"
import { dayAround } from "../src/lib/match-days.ts"
import { competitionMatches } from "../src/lib/match-model.ts"
import { competition, type TestMatch } from "./fixtures/competition.ts"

const ZONE = "Asia/Ho_Chi_Minh"
const days: TestMatch[] = [
  { key: "d1-a", a: "a", b: "b", scheduledAt: "2026-12-03T06:00:00Z" },
  { key: "d1-b", a: "c", b: "d", scheduledAt: "2026-12-03T09:00:00Z" },
  { key: "d2-b", a: "e", b: "f", scheduledAt: "2026-12-04T12:00:00Z" },
  { key: "d2-a", a: "g", b: "h", scheduledAt: "2026-12-04T06:00:00Z" },
  { key: "d3", a: "a", b: "c", scheduledAt: "2026-12-06T06:00:00Z" },
  { key: "open" },
]
const entries = competitionMatches([competition(days)])
const keys = (read: ReturnType<typeof dayAround>) =>
  read && [
    read.shown.day,
    read.shown.items.map(({ match }) => match.key),
    read.next?.day ?? null,
    read.previous?.items.length ?? 0,
  ]

test("today leads with its matches earliest first, the next day with matches and the day before", () => {
  assert.deepEqual(keys(dayAround(entries, ZONE, Date.parse("2026-12-04T01:00:00Z"))), [
    "2026-12-04",
    ["d2-a", "d2-b"],
    "2026-12-06",
    2,
  ])
})

test("a day without matches leads with the next day that has some", () => {
  assert.deepEqual(keys(dayAround(entries, ZONE, Date.parse("2026-12-05T03:00:00Z"))), ["2026-12-06", ["d3"], null, 2])
})

test("once every day has passed, the last one leads; days are read in the reader's zone", () => {
  assert.deepEqual(keys(dayAround(entries, ZONE, Date.parse("2026-12-09T03:00:00Z"))), ["2026-12-06", ["d3"], null, 2])
  assert.equal(dayAround(entries, "America/Los_Angeles", Date.parse("2026-12-04T01:00:00Z"))?.shown.day, "2026-12-03")
})
