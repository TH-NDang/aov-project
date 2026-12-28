import assert from "node:assert/strict"
import { test } from "node:test"
import { circuitMarksOf, tournamentMark } from "../src/features/competition/use-circuit-marks"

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

test("a tournament outside any circuit shows the mark drawn for it", () => {
  const marks = new Map([["apl-2026", "apl" as const]])
  assert.equal(tournamentMark(marks, "apl-2026", "arena-of-valor-premier-league-2026"), "apl")
  assert.equal(tournamentMark(marks, "42", "kwc-2027"), "kwc")
  assert.equal(tournamentMark(marks, "43", "some-cup-2027"), undefined)
  assert.equal(tournamentMark(marks, "44", undefined), undefined)
})
