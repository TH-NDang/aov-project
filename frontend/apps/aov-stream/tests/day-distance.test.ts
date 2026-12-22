import assert from "node:assert/strict"
import { test } from "node:test"
import { calendarDaysBetween } from "@aov/ui/lib/time-zone"
import { dayDistance, roughDistance } from "../src/lib/match-time.ts"

const words = (today: string, day: string, locale = "vi-VN") =>
  dayDistance(calendarDaysBetween(today, day, "UTC"), locale)

test("a play day reads by how far it is from today", () => {
  assert.equal(words("2026-12-05", "2026-12-05"), "Hôm nay")
  assert.equal(words("2026-12-05", "2026-12-06"), "Ngày mai")
  assert.equal(words("2026-12-05", "2026-12-04"), "Hôm qua")
  assert.equal(words("2026-12-05", "2026-12-08"), "3 ngày nữa")
  assert.equal(words("2026-12-05", "2026-12-02"), "3 ngày trước")
  assert.equal(words("2026-12-30", "2027-01-02"), "3 ngày nữa", "across a year end")
})

test("a play day's distance in English", () => {
  assert.equal(words("2026-12-05", "2026-12-06", "en"), "Tomorrow")
  assert.equal(words("2026-12-05", "2026-12-17", "en"), "In 12 days")
  assert.equal(words("2026-12-05", "2026-12-01", "en"), "4 days ago")
})

test("a moment reads in round words from now, either way", () => {
  const now = Date.parse("2026-12-19T13:00:00Z")
  const at = (iso: string) => Date.parse(iso)
  assert.equal(roughDistance(at("2026-12-19T10:00:00Z"), now), "3 giờ trước")
  assert.equal(roughDistance(at("2026-10-25T11:00:00Z"), now), "1 tháng trước")
  assert.equal(roughDistance(at("2026-12-24T13:00:00Z"), now), "5 ngày nữa")
  assert.equal(roughDistance(at("2026-12-19T12:59:30Z"), now), "Bây giờ")
  assert.equal(roughDistance(at("2026-12-05T13:00:00Z"), now, "en"), "2 weeks ago")
})
