import assert from "node:assert/strict"
import test from "node:test"
import { filledRuns, fittingLabels, niceTicks } from "../src/lib/chart-scale.ts"

test("an axis has round ticks around its values", () => {
  assert.deepEqual(niceTicks(47.3, 51.8, 3), [46, 48, 50, 52])
  assert.deepEqual(niceTicks(0, 100, 4), [0, 25, 50, 75, 100])
  assert.deepEqual(niceTicks(60000, 63000, 3), [60000, 61000, 62000, 63000])
  assert.ok(niceTicks(50, 50, 3).length >= 2)
})

test("a line breaks over a missing value", () => {
  assert.deepEqual(filledRuns([1, 2, null, 3, null, null, 4, 5]), [[0, 1], [3], [6, 7]])
  assert.deepEqual(filledRuns([null]), [])
})

test("the later label wins its room unless an earlier one must stay", () => {
  assert.deepEqual([...fittingLabels([{ x: 0 }, { x: 20 }, { x: 60 }], 30)].sort(), [1, 2])
  assert.deepEqual([...fittingLabels([{ x: 0, kept: true }, { x: 20 }, { x: 60 }], 30)].sort(), [0, 2])
})
