import assert from "node:assert/strict"
import test from "node:test"
import { boardWay, neighbourGroup, swipeStep } from "../src/features/warehouse/item-board-turn.ts"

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

test("only a long, mostly sideways path counts as a swipe", () => {
  assert.equal(swipeStep(-120, 20), 1)
  assert.equal(swipeStep(120, -20), -1)
  assert.equal(swipeStep(-40, 0), null)
  assert.equal(swipeStep(-120, 90), null)
})
