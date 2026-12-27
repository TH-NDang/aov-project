import assert from "node:assert/strict"
import { test } from "node:test"
import type { ViewReport } from "@aov/community-contracts/post-views"
import {
  beganWithin,
  busiest,
  chartTop,
  dayName,
  hasBefore,
  namedDays,
} from "../src/features/community/model/post-views-model"

const week = (...views: number[]) => views.map((count, index) => ({ day: `2026-12-${21 + index}`, views: count }))
const report = (since: string | null): ViewReport => ({ views: 1, before: 0, since, days: week(0, 0, 0, 0, 0, 0, 1) })

test("the period before is told only when the site counted all through it", () => {
  assert.equal(hasBefore(report("2026-12-14")), true)
  assert.equal(hasBefore(report("2026-12-15")), false)
  assert.equal(hasBefore(report(null)), false)
})

test("the day counting began is named while it lies within the period", () => {
  assert.equal(beganWithin(report("2026-12-25")), "2026-12-25")
  assert.equal(beganWithin(report("2026-12-21")), null)
  assert.equal(beganWithin(report(null)), null)
})

test("the chart ends at a round number whose half is whole, never under its highest day", () => {
  const top = (most: number) => chartTop(week(0, most))
  assert.deepEqual([0, 1, 3, 9, 10, 11, 70, 100, 101, 3300].map(top), [2, 2, 4, 10, 10, 20, 80, 100, 200, 4000])
})

test("a week names each of its days, longer periods some of them and always today", () => {
  const days = (count: number) => Array.from({ length: count }, () => ({ day: "2026-12-01", views: 0 }))
  assert.equal(namedDays(days(7)).size, 7)
  assert.deepEqual([...namedDays(days(30))], [1, 8, 15, 22, 29])
  assert.deepEqual([...namedDays(days(90))], [5, 26, 47, 68, 89])
})

test("the busiest day is the later of two alike, and none before anything is read", () => {
  assert.equal(busiest(week(2, 5, 5, 1)), 2)
  assert.equal(busiest(week(0, 0)), -1)
})

test("a day goes by its name in the week", () => {
  assert.equal(dayName("2026-12-26"), "Thứ Bảy 26/12")
})
