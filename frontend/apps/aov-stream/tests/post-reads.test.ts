import assert from "node:assert/strict"
import { test } from "node:test"
import { isNewReading, readPosts } from "../src/lib/post-reads.ts"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const NOW = Date.parse("2026-12-27T05:00:00Z")

test("a guest reads a post once a day, and an account's later reading is told again", () => {
  const read = (ago: number) => new Map([["a", NOW - ago]])
  assert.equal(isNewReading(new Map(), "a", NOW, false), true)
  assert.equal(isNewReading(read(23 * HOUR), "a", NOW, false), false)
  assert.equal(isNewReading(read(23 * HOUR), "b", NOW, false), true)
  assert.equal(isNewReading(read(24 * HOUR), "a", NOW, false), true)
  assert.equal(isNewReading(read(5 * MINUTE), "a", NOW, true), false)
  assert.equal(isNewReading(read(10 * MINUTE), "a", NOW, true), true)
})

test("what a guest read is read back without what is a day old or cannot be read", () => {
  const text = JSON.stringify([["old", NOW - 25 * HOUR], ["a", NOW - HOUR], ["b"], 3, [4, NOW]])
  assert.deepEqual([...readPosts(text, NOW)], [["a", NOW - HOUR]])
  assert.equal(readPosts("{", NOW).size, 0)
  assert.equal(readPosts(null, NOW).size, 0)
})
