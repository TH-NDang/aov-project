import assert from "node:assert/strict"
import { test } from "node:test"
import { captureDay } from "../src/lib/capture-day"

const ZONE = "Asia/Ho_Chi_Minh"

test("a day of this year leaves the year out", () => {
  const year = new Date().getUTCFullYear()

  assert.doesNotMatch(captureDay(`${year}-06-15T05:00:00Z`, ZONE), new RegExp(String(year)))
})

test("a day of another year names it", () => {
  assert.match(captureDay("2019-06-15T05:00:00Z", ZONE), /2019/)
})

test("the day is the one where the game was read, not the one in London", () => {
  assert.match(captureDay("2019-06-15T20:00:00Z", ZONE), /16/)
})
