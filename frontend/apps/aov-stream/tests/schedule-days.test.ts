import assert from "node:assert/strict"
import { test } from "node:test"
import { matchesOnDay } from "../src/lib/schedule-days.ts"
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
