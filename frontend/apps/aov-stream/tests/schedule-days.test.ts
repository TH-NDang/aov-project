import assert from "node:assert/strict"
import { test } from "node:test"
import { matchesOnDay, startsOnAnotherDay } from "../src/lib/schedule-days.ts"
import { competition, matchesOf } from "./fixtures/competition.ts"

const ZONE = "Asia/Ho_Chi_Minh"

const keys = (list: { match: { key: string } }[]) => list.map((entry) => entry.match.key)

test("a day of a month calendar lists its matches with an hour earliest first, then those with only the day", () => {
  const entries = matchesOf(
    competition([
      { key: "only-day", day: "2026-12-05" },
      { key: "evening", a: "a", b: "b", scheduledAt: "2026-12-05T12:00:00Z" },
      { key: "morning", a: "c", b: "d", scheduledAt: "2026-12-05T02:00:00Z" },
      { key: "also-day", day: "2026-12-05" },
      { key: "next-day", a: "a", b: "c", scheduledAt: "2026-12-06T02:00:00Z" },
      { key: "open" },
    ]),
  )
  assert.deepEqual(keys(matchesOnDay(entries, "2026-12-05", ZONE)), ["morning", "evening", "only-day", "also-day"])
})

test("a day of a month calendar is the organizer's, as the calendar counts it, whatever the reader's zone", () => {
  // 18:00 UTC on the 5th is already the 6th in Vietnam.
  const entries = matchesOf(competition([{ key: "late", a: "a", b: "b", scheduledAt: "2026-12-05T18:00:00Z" }]))
  assert.deepEqual(
    [keys(matchesOnDay(entries, "2026-12-05", ZONE)), keys(matchesOnDay(entries, "2026-12-06", ZONE))],
    [[], ["late"]],
  )
})

test("a match under a day of the organizer's calendar says when it starts on another day for the reader", () => {
  const entries = matchesOf(
    competition([
      // 13:00 on the 5th in Vietnam, 22:00 on the 4th in Los Angeles.
      { key: "early", a: "a", b: "b", scheduledAt: "2026-12-05T06:00:00Z" },
      // 19:00 on the 5th in Vietnam, 04:00 on the 5th in Los Angeles.
      { key: "late", a: "c", b: "d", scheduledAt: "2026-12-05T12:00:00Z" },
      { key: "only-day", day: "2026-12-05" },
    ]),
  )
  const another = (zone: string) => keys(entries.filter((entry) => startsOnAnotherDay(entry, "2026-12-05", zone)))
  assert.deepEqual([another("America/Los_Angeles"), another(ZONE)], [["early"], []])
})
