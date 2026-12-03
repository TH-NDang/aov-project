import assert from "node:assert/strict"
import { test } from "node:test"
import {
  COOLDOWN_REDUCTION_STOPS,
  cooldownReading,
  reducedCooldown,
  reducedRanks,
  savedReduction,
  takesReduction,
} from "../src/lib/cooldown-reduction.ts"

test("the slider stops at every 5 percent up to the game's cap of 40", () => {
  assert.deepEqual(COOLDOWN_REDUCTION_STOPS, [0, 5, 10, 15, 20, 25, 30, 35, 40])
})

test("a saved reduction is read back only where it is a stop of the slider", () => {
  assert.equal(savedReduction(40), 40)
  assert.equal(savedReduction(15), 15)
  assert.equal(savedReduction(45), 0)
  assert.equal(savedReduction(12), 0)
  assert.equal(savedReduction(-5), 0)
  assert.equal(savedReduction("20"), 0)
  assert.equal(savedReduction(null), 0)
})

test("a skill in a slot of the kit takes the reduction and a passive does not", () => {
  assert.equal(takesReduction("ACTIVE", 1), true)
  assert.equal(takesReduction("ACTIVE", 3), true)
  assert.equal(takesReduction("ACTIVE", 4), true)
  assert.equal(takesReduction("PASSIVE", 0), false)
  assert.equal(takesReduction("ACTIVE", null), false)
  assert.equal(takesReduction("ACTIVE", 0), false)
})

test("the reduction takes its share off the cooldown, to a tenth of a second", () => {
  assert.equal(reducedCooldown(7, 40), 4.2)
  assert.equal(reducedCooldown(12.5, 40), 7.5)
  assert.equal(reducedCooldown(6.7, 15), 5.7)
  assert.equal(reducedCooldown(10, 0), 10)
})

test("every rank's cooldown takes the reduction, or the skill's one cooldown without a level table", () => {
  assert.deepEqual(reducedRanks([7, 6.7, 6.4, 6.1, 5.8, 5.5], null, 20), [5.6, 5.4, 5.1, 4.9, 4.6, 4.4])
  assert.deepEqual(reducedRanks([40, 35, 30], null, 0), [40, 35, 30])
  assert.deepEqual(reducedRanks(null, 9, 20), [7.2])
  assert.deepEqual(reducedRanks([], 9, 0), [9])
  assert.deepEqual(reducedRanks(null, null, 20), [])
})

test("the cooldown reads from the first to the last rank after the reduction", () => {
  const ranks = [7, 6.7, 6.4, 6.1, 5.8, 5.5]
  assert.equal(cooldownReading(ranks, null, 0), "7s → 5.5s")
  assert.equal(cooldownReading(ranks, null, 40), "4.2s → 3.3s")
  assert.equal(cooldownReading([10, 10, 10], null, 20), "8s")
  assert.equal(cooldownReading(null, 9, 20), "7.2s")
  assert.equal(cooldownReading(null, null, 20), null)
})
