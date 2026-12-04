import assert from "node:assert/strict"
import { test } from "node:test"
import { dayMoment } from "../src/lib/match-days.ts"
import {
  scheduleDay,
  scheduleGroups,
  scheduleParts,
  undecidedMatches,
  unpairedOnDay,
} from "../src/lib/match-schedule.ts"
import { scheduleDayMarks } from "../src/lib/schedule-days.ts"
import { competition, matchesOf, on } from "./fixtures/competition.ts"

const ZONE = "Asia/Ho_Chi_Minh"
const NOW = Date.parse("2026-11-20T00:00:00Z")

/** A Swiss stage: its first round has hours and pairs, the next rounds only a day, as organizers announce them. */
const swiss = () =>
  matchesOf(
    competition([
      { key: "r1-a", a: "a", b: "b", scheduledAt: on(24) },
      { key: "r1-b", a: "c", b: "d", scheduledAt: on(24) },
      { key: "r2-a", day: "2026-11-25" },
      { key: "r2-b", day: "2026-11-25" },
      { key: "show", a: "a", b: "c", scheduledAt: "2026-11-25T12:00:00Z" },
      { key: "r3", a: "a", day: "2026-11-26" },
      { key: "open" },
    ]),
  )

const keys = (list: { match: { key: string } }[]) => list.map((entry) => entry.match.key)

test("a day without an hour is placed at the zone's wall clock on that day", () => {
  assert.equal(dayMoment("2026-12-05", ZONE), Date.parse("2026-12-05T05:00:00Z"))
  assert.equal(dayMoment("2026-12-05", ZONE, "23:59"), Date.parse("2026-12-05T16:59:00Z"))
  assert.equal(dayMoment("2026-12-05", "America/New_York"), Date.parse("2026-12-05T17:00:00Z"))
  assert.equal(
    dayMoment("2026-12-05", "Not/A_Zone"),
    Date.parse("2026-12-05T12:00:00Z"),
    "an unknown zone reads as UTC",
  )
  assert.ok(Number.isNaN(dayMoment("someday", ZONE)))
})

test("matches with only a day come next on that day, after its matches with an hour", () => {
  const { upcoming } = scheduleParts(swiss(), NOW)

  assert.deepEqual(keys(upcoming), ["r1-a", "r1-b", "show", "r2-a", "r2-b", "r3", "open"])
  assert.deepEqual(
    scheduleGroups(upcoming, ZONE, NOW).map((group) => [group.key, keys(group.items)]),
    [
      ["2026-11-24", ["r1-a", "r1-b"]],
      ["2026-11-25", ["show", "r2-a", "r2-b"]],
      ["2026-11-26", ["r3"]],
      ["open", ["open"]],
    ],
  )
})

test("a day without an hour is the same date in every zone", () => {
  const [, , dayOnly] = swiss()

  for (const zone of [ZONE, "America/Los_Angeles", "Pacific/Kiritimati"]) {
    assert.equal(scheduleDay(dayOnly!, zone), "2026-11-25", zone)
    assert.equal(scheduleGroups([dayOnly!], zone, NOW)[0]!.key, "2026-11-25", zone)
  }
})

test("the days of a schedule count matches that have only a day", () => {
  assert.deepEqual(
    scheduleDayMarks(swiss(), ZONE, NOW).map(({ day, count }) => [day, count]),
    [
      ["2026-11-24", 2],
      ["2026-11-25", 3],
      ["2026-11-26", 1],
    ],
  )
})

test("a day's matches not paired yet are counted by stage, and stay out of the undecided count", () => {
  const day = scheduleGroups(scheduleParts(swiss(), NOW).upcoming, ZONE, NOW)[1]!
  const { undecided, rest } = unpairedOnDay(day.items, "stage")

  assert.deepEqual(
    undecided.map(({ entry, count }) => [entry.match.key, count]),
    [["r2-a", 2]],
  )
  assert.deepEqual(keys(rest), ["show"])
  assert.deepEqual(
    undecidedMatches(swiss()).undecided.map(({ entry, count }) => [entry.match.key, count]),
    [["open", 1]],
    "only the match with neither a team nor a day is undecided",
  )
  assert.deepEqual(
    unpairedOnDay(swiss()).undecided.map(({ count }) => count),
    [2],
    "a named team keeps its own row",
  )
})
