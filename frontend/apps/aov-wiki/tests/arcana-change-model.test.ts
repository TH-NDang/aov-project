import assert from "node:assert/strict"
import { test } from "node:test"
import { lowerTierChanges } from "../src/features/warehouse/arcana-change-model.ts"

test("the changes of the lower tiers stay out of the count once the top tier changed too", () => {
  const ids = lowerTierChanges([
    { id: "health-3", tier: 3, changed: true },
    { id: "health-2", tier: 2, changed: true },
    { id: "speed-3", tier: 3, changed: false },
  ])
  assert.deepEqual([...ids], ["health-2"])
})

test("a version that changed only a lower tier keeps its changes in the count", () => {
  assert.equal(
    lowerTierChanges([
      { id: "health-3", tier: 3, changed: false },
      { id: "health-2", tier: 2, changed: true },
    ]).size,
    0,
  )
})
