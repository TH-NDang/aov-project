import assert from "node:assert/strict"
import { test } from "node:test"
import { matchInPlay } from "../src/features/esports/model/match-publishing"

const HOUR = 3_600_000
const start = Date.parse("2026-12-06T11:00:00Z")
const series = { scheduledAt: "2026-12-06T11:00:00Z", result: null }

test("a match is on from an hour before its time until twelve hours after, while it has no result", () => {
  assert.equal(matchInPlay(series, start - 2 * HOUR), false)
  assert.equal(matchInPlay(series, start - HOUR), true)
  assert.equal(matchInPlay(series, start + 3 * HOUR), true)
  assert.equal(matchInPlay(series, start + 12 * HOUR), true)
  assert.equal(matchInPlay(series, start + 13 * HOUR), false)
})

test("a match with a result, or without an hour, is not on", () => {
  const result = { scoreA: 3, scoreB: 1, sourceUrl: "https://example.com", verification: "PRIMARY" as const }
  assert.equal(matchInPlay({ ...series, result }, start + HOUR), false)
  assert.equal(matchInPlay({ result: null }, start), false)
})
