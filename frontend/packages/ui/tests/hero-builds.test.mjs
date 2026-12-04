import assert from "node:assert/strict"
import { test } from "node:test"
import { buildsHaveArcana, chosenTogether, enchantmentBranches } from "../src/lib/hero-builds.ts"

test("enchantments split into the main branch and the two side slots, in slot order", () => {
  const entries = [5, 1, 4, 3, 2].map((slot) => ({ slot, enchantmentId: `e${slot}` }))
  const { main, side } = enchantmentBranches(entries)
  assert.deepEqual(
    main.map((entry) => entry.slot),
    [1, 2, 3],
  )
  assert.deepEqual(
    side.map((entry) => entry.slot),
    [4, 5],
  )
})

test("the arcana part shows only when some build of the list has an arcana page", () => {
  assert.equal(buildsHaveArcana([{ arcana: [] }, { arcana: [] }]), false)
  assert.equal(buildsHaveArcana([{ arcana: [] }, { arcana: [{ arcanaId: "a", quantity: 10 }] }]), true)
})

test("a build chosen by several pro players says how many", () => {
  assert.deepEqual(chosenTogether(3), ["3 người chơi pro cùng chọn", "Chosen by 3 pro players"])
})
