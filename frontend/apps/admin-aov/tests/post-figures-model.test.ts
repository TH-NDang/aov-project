import assert from "node:assert/strict"
import { test } from "node:test"
import type { PostFigures } from "@aov/community-contracts/post-figures"
import { busiest, chartTop, dayName, measured, namedDays } from "../src/features/community/model/post-figures-model"

const week = (...amounts: number[]) => amounts.map((amount, index) => ({ day: `2026-12-${21 + index}`, amount }))
const figures = (viewsSince: string | null): PostFigures => ({
  views: 6,
  viewsBefore: 4,
  likes: 2,
  likesBefore: 1,
  viewsSince,
  days: week(0, 0, 0, 0, 0, 0, 6).map(({ day, amount }) => ({ day, views: amount, likes: 1 })),
})

test("the views of the period before are told only when the site counted all through it", () => {
  assert.equal(measured(figures("2026-12-14"), "VIEWS").before, 4)
  assert.equal(measured(figures("2026-12-15"), "VIEWS").before, null)
  assert.equal(measured(figures(null), "VIEWS").before, null)
})

test("the day views began to be counted is named while it lies within the period", () => {
  assert.equal(measured(figures("2026-12-25"), "VIEWS").began, "2026-12-25")
  assert.equal(measured(figures("2026-12-21"), "VIEWS").began, null)
  assert.equal(measured(figures(null), "VIEWS").counted, false)
})

test("likes are on record from the first one", () => {
  const { total, before, began, counted, days } = measured(figures(null), "LIKES")
  assert.deepEqual({ total, before, began, counted }, { total: 2, before: 1, began: null, counted: true })
  assert.deepEqual(days.at(-1), { day: "2026-12-27", amount: 1 })
})

test("the chart ends at a round number whose half is whole, never under its highest day", () => {
  const top = (most: number) => chartTop(week(0, most))
  assert.deepEqual([0, 1, 3, 9, 10, 11, 70, 100, 101, 3300].map(top), [2, 2, 4, 10, 10, 20, 80, 100, 200, 4000])
})

test("a week names each of its days, longer periods some of them and always today", () => {
  const days = (count: number) => Array.from({ length: count }, () => ({ day: "2026-12-01", amount: 0 }))
  assert.equal(namedDays(days(7)).size, 7)
  assert.deepEqual([...namedDays(days(30))], [1, 8, 15, 22, 29])
  assert.deepEqual([...namedDays(days(90))], [5, 26, 47, 68, 89])
})

test("the busiest day is the later of two alike, and none before anything is counted", () => {
  assert.equal(busiest(week(2, 5, 5, 1)), 2)
  assert.equal(busiest(week(0, 0)), -1)
})

test("a day goes by its name in the week", () => {
  assert.equal(dayName("2026-12-26"), "Thứ Bảy 26/12")
})
