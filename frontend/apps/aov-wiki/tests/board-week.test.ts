import assert from "node:assert/strict"
import { test } from "node:test"
import { boardTimeline } from "../src/lib/board-timeline.ts"
import { boardWeek, captureSpan, weekLabel, weeksTogether } from "../src/lib/board-week.ts"

const capture = (periodLabel: string | null) => ({
  periodLabel,
  capturedAt: "2026-12-20T05:00:00Z",
  sourceTimeZone: "Asia/Ho_Chi_Minh",
})

test("a capture tells the days it sums up from the note beside it", () => {
  assert.deepEqual(boardWeek(capture("13/12/2026 đến 19/12/2026")), { from: "2026-12-13", to: "2026-12-19" })
})

test("a capture without that note has no days of its own", () => {
  assert.equal(boardWeek(capture(null)), null)
  assert.equal(boardWeek(capture("7 ngày gần nhất")), null)
})

test("a week is written as short as it stays clear", () => {
  assert.equal(weekLabel({ from: "2026-12-13", to: "2026-12-19" }), "13–19/12")
  assert.equal(weekLabel({ from: "2026-12-13", to: "2026-12-19" }, true), "13–19/12/2026")
  assert.equal(weekLabel({ from: "2026-11-28", to: "2026-12-04" }, true), "28/11–04/12/2026")
  assert.equal(weekLabel({ from: "2026-12-28", to: "2027-01-03" }, true), "28/12/2026–03/01/2027")
})

test("figures of unknown days are dated by their pictures", () => {
  assert.equal(captureSpan(capture(null)), "20/12")
  assert.equal(captureSpan(capture(null), true), "20/12/2026")
})

test("boards together cover from the earliest day to the latest", () => {
  const weeks = [
    { from: "2026-12-13", to: "2026-12-19" },
    { from: "2026-12-14", to: "2026-12-20" },
  ]
  assert.deepEqual(weeksTogether(weeks), { from: "2026-12-13", to: "2026-12-20" })
  assert.equal(weeksTogether([...weeks, null]), null)
})

const shown = { from: "2026-12-13", to: "2026-12-19" }

test("the line runs from the first patch to today, each day as wide", () => {
  const line = boardTimeline({ shown, patches: ["2026-12-10"], today: "2026-12-23" })
  assert.equal(line.hasToday, true)
  // A day of room, 14 days from the patch to today with both, and the rest of today.
  assert.deepEqual(line.patches, [1 / 15])
  assert.deepEqual(line.shown, { at: 4 / 15, length: 7 / 15 })
})

test("a week long past ends the line itself", () => {
  const line = boardTimeline({ shown, patches: [], today: "2027-02-01" })
  assert.equal(line.hasToday, false)
  assert.deepEqual(line.shown, { at: 1 / 9, length: 7 / 9 })
})

test("the week compared with opens the line when it is the earliest", () => {
  const before = { from: "2026-12-06", to: "2026-12-12" }
  const line = boardTimeline({ shown, before, patches: ["2026-12-10"], today: "2026-12-20" })
  assert.equal(line.before!.at, 1 / 16)
  assert.ok(line.before!.at < line.patches[0]! && line.patches[0]! < line.shown.at)
})
