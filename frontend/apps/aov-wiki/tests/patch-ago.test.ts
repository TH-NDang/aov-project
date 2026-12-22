import assert from "node:assert/strict"
import test from "node:test"
import { patchAgo } from "../src/lib/patch-day-label.ts"

const HCM = "Asia/Ho_Chi_Minh"
const now = new Date("2026-12-22T05:00:00Z")
const ago = (value: string, locale = "vi-VN") => patchAgo(value, HCM, locale, now)

test("a version's age counts whole calendar days of the market", () => {
  assert.equal(ago("2026-12-22"), "Hôm nay")
  assert.equal(ago("2026-12-21"), "Hôm qua")
  assert.equal(ago("2026-12-10"), "12 ngày trước")
  // 18:00 UTC on the 20th is already the 21st in Vietnam.
  assert.equal(ago("2026-12-20T18:00:00Z"), "Hôm qua")
})

test("a version's age moves to weeks, months and years", () => {
  assert.equal(ago("2026-11-26"), "3 tuần trước")
  assert.equal(ago("2026-09-29"), "2 tháng trước")
  assert.equal(ago("2025-12-23"), "11 tháng trước")
  assert.equal(ago("2024-12-10"), "2 năm trước")
  assert.equal(ago("2026-11-26", "en-US"), "3 weeks ago")
})

test("a day still to come has no age", () => {
  assert.equal(ago("2026-12-23"), undefined)
  assert.equal(ago("not a day"), undefined)
})
