import assert from "node:assert/strict"
import { test } from "node:test"
import { regionClocks } from "../src/features/community/model/region-clocks.ts"

const NOW = Date.parse("2026-12-26T16:42:00Z")

const shown = (timeZone: string, locale = "vi-VN", now = NOW) =>
  regionClocks(now, timeZone, locale).map(({ code, clock, half, apart }) => [code, clock + half, apart])

test("each main region shows the time on its own wall, and how far it is from the reader's", () => {
  assert.deepEqual(shown("Asia/Ho_Chi_Minh"), [
    ["VN", "23:42", null],
    ["TH", "23:42", null],
    ["TW", "00:42", "+1"],
    ["ID", "23:42", null],
  ])
})

test("a language that counts twelve hours keeps the half of the day apart from the clock", () => {
  const [vietnam, , taiwan] = regionClocks(NOW, "Asia/Ho_Chi_Minh", "en-US")

  assert.deepEqual([vietnam.clock, vietnam.half], ["11:42", "PM"])
  assert.deepEqual([taiwan.clock, taiwan.half], ["12:42", "AM"])
})

test("the distance counts the minutes of a zone off the hour and the hour a zone moves in summer", () => {
  const distance = (timeZone: string, now = NOW) => regionClocks(now, timeZone, "vi-VN")[0].apart

  assert.equal(distance("Asia/Kolkata"), "+1:30")
  assert.equal(distance("Asia/Tokyo"), "−2")
  assert.equal(distance("America/New_York"), "+12")
  assert.equal(distance("America/New_York", Date.parse("2026-07-01T00:00:00Z")), "+11")
})
