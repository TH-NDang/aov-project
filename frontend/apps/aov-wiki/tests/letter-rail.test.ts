import assert from "node:assert/strict"
import { test } from "node:test"
import { placeOnRail, swellOf } from "../src/features/hero/model/letter-rail.ts"

test("A height in the column falls on the letter drawn there", () => {
  // Letters 18px tall from 6px down: the fourth letter (index 3) spans 60 to 78.
  assert.equal(Math.floor(placeOnRail(61, 6, 18, 25)), 3)
  assert.equal(Math.floor(placeOnRail(77, 6, 18, 25)), 3)
  assert.equal(Math.floor(placeOnRail(79, 6, 18, 25)), 4)
})

test("A height beyond the letters keeps to the first or the last letter", () => {
  assert.equal(Math.floor(placeOnRail(-30, 6, 18, 25)), 0)
  assert.equal(Math.floor(placeOnRail(9000, 6, 18, 25)), 24)
})

test("The letter under the pointer swells fully and its neighbours less, fading out", () => {
  assert.equal(swellOf(3, 3.5), 1)
  assert.ok(swellOf(4, 3.5) > swellOf(5, 3.5))
  assert.ok(swellOf(5, 3.5) > 0)
  assert.equal(swellOf(7, 3.5), 0)
  assert.equal(swellOf(3, undefined), 0)
})
