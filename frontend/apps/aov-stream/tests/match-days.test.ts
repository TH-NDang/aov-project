import assert from "node:assert/strict"
import { test } from "node:test"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import { dayAround, dayStart, matchDays } from "../src/lib/match-days.ts"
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

/** A Swiss stage at rest between rounds: the rounds to come have a day but no hour yet, the playoffs their hours. */
const rest: TestMatch[] = [
  { key: "r2", a: "a", b: "b", scheduledAt: "2026-12-06T06:00:00Z" },
  { key: "r3-b", day: "2026-12-09" },
  { key: "r3-a", day: "2026-12-09" },
  { key: "show", a: "c", b: "d", scheduledAt: "2026-12-09T12:00:00Z" },
  { key: "r4", day: "2026-12-10" },
  { key: "someday", day: "soon" },
  { key: "final", scheduledAt: "2026-12-17T06:00:00Z" },
]
const resting = competitionMatches([competition(rest)])

test("on a rest day the next round leads, its matches without an hour after the day's matches that have one", () => {
  const read = dayAround(resting, ZONE, Date.parse("2026-12-07T10:15:00Z"))
  assert.deepEqual(keys(read), ["2026-12-09", ["show", "r3-b", "r3-a"], "2026-12-10", 1])
  assert.equal(read!.shown.at, Date.parse("2026-12-09T12:00:00Z"), "the day is written from its first hour")
  assert.equal(dayStart(read!.shown), Date.parse("2026-12-09T12:00:00Z"))
})

test("a day of matches without an hour stands at its noon and has no start; a day that is no date counts nowhere", () => {
  const read = dayAround(resting, ZONE, Date.parse("2026-12-09T18:00:00Z"))
  assert.deepEqual(keys(read), ["2026-12-10", ["r4"], "2026-12-17", 3])
  assert.equal(read!.shown.at, Date.parse("2026-12-10T05:00:00Z"))
  assert.equal(dayStart(read!.shown), null)
  assert.ok(!matchDays(resting, ZONE).some(({ items }) => items.some(({ match }) => match.key === "someday")))
})

test("a day without an hour is the same date in every zone, and each day is written as itself there", () => {
  const far = matchDays(resting, "Pacific/Kiritimati")
  assert.deepEqual(
    far.map(({ day, items }) => [day, items.map(({ match }) => match.key)]),
    [
      ["2026-12-06", ["r2"]],
      ["2026-12-09", ["r3-b", "r3-a"]],
      ["2026-12-10", ["show", "r4"]],
      ["2026-12-17", ["final"]],
    ],
  )
  for (const zone of [ZONE, "Pacific/Kiritimati", "America/Los_Angeles"])
    for (const { day, at } of matchDays(resting, zone)) assert.equal(dayKeyInZone(at, zone), day, zone)
})
