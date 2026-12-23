import assert from "node:assert/strict"
import { test } from "node:test"
import { facetOptions } from "../src/features/tournaments/model/facet-options"

test("a filter offers only values that find something, and keeps the one it is set to", () => {
  const label = (value: string) => `Hạng ${value}`
  assert.deepEqual(facetOptions({ B: 2, A: 3, C: 0 }, "", label, { order: ["S", "A", "B"] }), [
    ["A", "Hạng A (3)"],
    ["B", "Hạng B (2)"],
  ])
  assert.deepEqual(facetOptions({ A: 3 }, "S", label, { order: ["S", "A"] }), [
    ["S", "Hạng S (0)"],
    ["A", "Hạng A (3)"],
  ])
  const newestFirst = { compare: (a: string, b: string) => Number(b) - Number(a) }
  assert.deepEqual(
    facetOptions({ 2024: 1, 2026: 2, 2025: 3 }, "", String, newestFirst).map(([value]) => value),
    ["2026", "2025", "2024"],
  )
  assert.deepEqual(facetOptions(undefined, "S", label), [["S", "Hạng S"]], "no figures before they arrive")
})
