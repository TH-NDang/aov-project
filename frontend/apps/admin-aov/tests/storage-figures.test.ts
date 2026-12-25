import assert from "node:assert/strict"
import { test } from "node:test"
import type { StorageSummary } from "../src/features/files/files-api"
import { holdings, mainHoldings, monthCost, uploadMonths, worstLevel } from "../src/features/system/storage-figures"
import { storageSummary } from "./fixtures/storage-summary"

const GB = 1_000_000_000

test("what takes the room is one list over every store, the largest first, each with the page of its files", () => {
  assert.deepEqual(
    holdings(storageSummary()).map(({ name, bytes, to }) => [name, bytes, to]),
    [
      ["Ảnh trang phục", 2 * GB, "/files?type=HERO_SKIN_ART&needsCredit=false"],
      ["Bản thu nhỏ cho Wiki", GB, undefined],
      ["Ảnh tướng theo patch", 0.9 * GB, "/files/sources"],
      ["Tải lên đang chờ", 0.01 * GB, undefined],
    ],
  )
})

test("only kinds that matter to the room are shown first", () => {
  const of = (...sizes: number[]) => sizes.map((bytes, at) => ({ key: `${at}`, name: "", files: 1, bytes }))
  assert.equal(mainHoldings(of(60, 35, 2, 2, 1)), 2)
  assert.equal(mainHoldings(of(60, 36, 4)), 3, "one left out would take as much room as the line that says so")
  assert.equal(mainHoldings(of(50, 50)), 2)
  assert.equal(mainHoldings([]), 0)
})

test("a month costs only what is past the free tier", () => {
  assert.equal(monthCost(storageSummary()), 0)
  const past = storageSummary({
    storage: { source: "DATABASE", bytes: 14 * GB, share: 1.4, level: "OVER" },
    operations: { ...storageSummary().operations, classA: 3_000_000 },
  })
  assert.equal(Number(monthCost(past).toFixed(4)), 4 * 0.015 + 2 * 4.5)
})

test("the state is that of the limit that is nearest", () => {
  const with_ = (classALevel: StorageSummary["storage"]["level"]) =>
    storageSummary({ operations: { ...storageSummary().operations, classALevel } })
  assert.equal(worstLevel(with_("OK")), "OK")
  assert.equal(worstLevel(with_("CRITICAL")), "CRITICAL")
})

test("months start at the first upload, the newest on top", () => {
  const month = (name: string, files: number) => ({ month: name, files, bytes: files, classA: 0, classB: 0 })
  const names = (...months: StorageSummary["months"]) =>
    uploadMonths(storageSummary({ months })).map(({ month: name }) => name)
  assert.deepEqual(names(month("2026-09", 0), month("2026-10", 3), month("2026-11", 0)), ["2026-11", "2026-10"])
  assert.deepEqual(names(month("2026-10", 0), month("2026-11", 0)), ["2026-11"], "the current month stays")
})
