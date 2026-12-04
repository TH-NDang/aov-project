import assert from "node:assert/strict"
import { test } from "node:test"
import { circuitMarksOf } from "../src/features/competition/use-circuit-marks"

test("a season takes the mark of its circuit, and only a circuit with a drawn mark gives one", () => {
  const pages = [
    { id: "p-apl", code: "arena-of-valor-premier-league" },
    { id: "p-other", code: "some-cup" },
  ]
  const plans = [
    { id: "apl-2026", circuitPageId: "p-apl" },
    { id: "other-2026", circuitPageId: "p-other" },
    { id: "alone", circuitPageId: null },
    { id: "unknown-page", circuitPageId: "p-missing" },
  ]
  assert.deepEqual([...circuitMarksOf(plans, pages)], [["apl-2026", "apl"]])
  assert.equal(circuitMarksOf(undefined, pages).size, 0)
  assert.equal(circuitMarksOf(plans, undefined).size, 0)
})
