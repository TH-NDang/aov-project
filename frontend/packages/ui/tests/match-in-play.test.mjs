import assert from "node:assert/strict"
import { test } from "node:test"
import { matchInPlay, settlesBestOf } from "../src/lib/match-in-play.ts"

const HOUR = 3_600_000
const scheduledAt = "2026-12-07T09:00:00Z"
const start = Date.parse(scheduledAt)

test("a match is on from an hour before its hour until twelve hours after", () => {
  const match = { scheduledAt, bestOf: 3 }
  assert.equal(matchInPlay(match, start - 2 * HOUR), false)
  assert.equal(matchInPlay(match, start - HOUR), true)
  assert.equal(matchInPlay(match, start + 3 * HOUR), true)
  assert.equal(matchInPlay(match, start + 12 * HOUR), true)
  assert.equal(matchInPlay(match, start + 13 * HOUR), false)
})

test("a score short of a win leaves the match on, a settling score ends it", () => {
  assert.equal(matchInPlay({ scheduledAt, bestOf: 3, scoreA: 1, scoreB: 0 }, start + HOUR), true)
  assert.equal(matchInPlay({ scheduledAt, bestOf: 3, scoreA: 1, scoreB: 1 }, start + HOUR), true)
  assert.equal(matchInPlay({ scheduledAt, bestOf: 3, scoreA: 2, scoreB: 1 }, start + HOUR), false)
  assert.equal(matchInPlay({ scheduledAt, bestOf: 1, scoreA: 0, scoreB: 1 }, start + HOUR), false)
  assert.equal(matchInPlay({ scheduledAt, bestOf: 2, scoreA: 1, scoreB: 0 }, start + HOUR), true)
  assert.equal(matchInPlay({ scheduledAt, bestOf: 2, scoreA: 1, scoreB: 1 }, start + HOUR), false)
})

test("a match without an hour is never taken to be on", () => {
  assert.equal(matchInPlay({ scheduledAt: null, bestOf: 3 }, start), false)
  assert.equal(matchInPlay({ bestOf: 3 }, start), false)
})

test("a best-of is settled by more than half of its games, an even one when played out", () => {
  assert.equal(settlesBestOf(5, 3, 0), true)
  assert.equal(settlesBestOf(5, 2, 2), false)
  assert.equal(settlesBestOf(7, 4, 3), true)
  assert.equal(settlesBestOf(2, 2, 0), true)
  assert.equal(settlesBestOf(2, 1, 0), false)
})
