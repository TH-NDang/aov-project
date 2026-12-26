import assert from "node:assert/strict"
import test from "node:test"
import { boardWay, fingerPath, goesOver, neighbourGroup } from "../src/features/warehouse/item-board-turn.ts"

const groups = ["cong", "phep", "thu"].map((code) => ({ code }))

test("the board runs the way its tab lies from the one before", () => {
  assert.equal(boardWay(groups, "cong", "thu"), "next")
  assert.equal(boardWay(groups, "thu", "phep"), "prev")
})

test("the board changes without running where a group has no tab or stays the same", () => {
  assert.equal(boardWay(groups, "", "cong"), null)
  assert.equal(boardWay(groups, "cong", "gone"), null)
  assert.equal(boardWay(groups, "phep", "phep"), null)
})

test("a swipe reaches the group beside, and stops at either end of the tabs", () => {
  assert.equal(neighbourGroup(groups, "cong", 1), "phep")
  assert.equal(neighbourGroup(groups, "cong", -1), null)
  assert.equal(neighbourGroup(groups, "thu", 1), null)
  assert.equal(neighbourGroup(groups, "gone", 1), null)
})

test("a finger turns the board once it has gone sideways, and leaves a scroll to the page", () => {
  assert.equal(fingerPath(-4, 3), null)
  assert.equal(fingerPath(-14, 3), "turn")
  assert.equal(fingerPath(14, -3), "turn")
  assert.equal(fingerPath(3, 14), "scroll")
  assert.equal(fingerPath(14, 12), "scroll")
})

test("the board goes over when carried far enough or flicked that way, else it comes back", () => {
  assert.equal(goesOver(-150, 0, 390), true)
  assert.equal(goesOver(-60, 0, 390), false)
  assert.equal(goesOver(-60, -0.6, 390), true)
  assert.equal(goesOver(60, 0.6, 390), true)
  // Carried far, then flicked back.
  assert.equal(goesOver(-200, 0.6, 390), false)
})
