import assert from "node:assert/strict"
import { test } from "node:test"
import { ARRIVAL_STEP_LIMIT, arrivalSteps, placeOnRail } from "../src/features/hero/model/letter-rail.ts"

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

test("A short run lights one card after the next, its index card first", () => {
  assert.deepEqual(arrivalSteps(4), [0, 1, 2, 3])
  assert.deepEqual(arrivalSteps(0), [])
})

test("A long run is lit in no more steps than a short one", () => {
  const steps = arrivalSteps(30)
  assert.equal(steps.length, 30)
  assert.equal(steps[0], 0)
  assert.equal(steps.at(-1), ARRIVAL_STEP_LIMIT)
  assert.ok(steps.every((step, index) => index === 0 || step >= steps[index - 1]!))
})
