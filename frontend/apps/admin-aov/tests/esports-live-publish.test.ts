import assert from "node:assert/strict"
import { test } from "node:test"
import { matchInPlay } from "../src/features/esports/model/match-publishing"

const HOUR = 3_600_000
const start = Date.parse("2026-12-06T11:00:00Z")
const series = { scheduledAt: "2026-12-06T11:00:00Z", bestOf: 5, result: null }
const scored = (scoreA: number, scoreB: number) => ({
  ...series,
  result: { scoreA, scoreB, sourceUrl: "https://example.com", verification: "PRIMARY" as const },
})

test("a match is on from an hour before its time until twelve hours after, while no score settled it", () => {
  assert.equal(matchInPlay(series, start - 2 * HOUR), false)
  assert.equal(matchInPlay(series, start - HOUR), true)
  assert.equal(matchInPlay(series, start + 3 * HOUR), true)
  assert.equal(matchInPlay(series, start + 12 * HOUR), true)
  assert.equal(matchInPlay(series, start + 13 * HOUR), false)
})

test("a score short of a win keeps the match on; a settling score or no hour does not", () => {
  assert.equal(matchInPlay(scored(1, 0), start + HOUR), true)
  assert.equal(matchInPlay(scored(3, 1), start + HOUR), false)
  assert.equal(matchInPlay({ bestOf: 5, result: null }, start), false)
})
