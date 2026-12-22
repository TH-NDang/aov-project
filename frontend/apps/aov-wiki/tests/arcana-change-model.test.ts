import assert from "node:assert/strict"
import { test } from "node:test"
import { arcanaShiftTone, arcanaStatShifts, lowerTierChanges } from "../src/features/warehouse/arcana-change-model.ts"

const health = (value: number) => ({ key: "max-health", value, unit: null })
const lifesteal = { key: "physical-lifesteal", value: 1, unit: "%" }

test("a raised figure keeps its old figure beside it and reads as a rise", () => {
  const [line] = arcanaStatShifts([health(90)], [health(75)])
  assert.deepEqual(line, { stat: health(90), was: 75 })
  assert.equal(arcanaShiftTone(line), "up")
})

test("a lowered figure reads as a fall", () => {
  assert.equal(arcanaShiftTone(arcanaStatShifts([health(60)], [health(75)])[0]), "down")
})

test("a stat the version left alone carries no old figure", () => {
  assert.deepEqual(arcanaStatShifts([health(75), lifesteal], [health(70), lifesteal])[1], { stat: lifesteal })
})

test("a swapped stat shows the one taken off right above the one that replaced it", () => {
  const armor = { key: "armor", value: 1.5, unit: null }
  const magicDefense = { key: "magic-defense", value: 1.2, unit: null }
  assert.deepEqual(arcanaStatShifts([lifesteal, armor], [lifesteal, magicDefense]), [
    { stat: lifesteal },
    { stat: magicDefense, removed: true },
    { stat: armor, added: true },
  ])
})

test("without the arcana as it was, the lines are its stats alone", () => {
  assert.deepEqual(arcanaStatShifts([health(90)], undefined), [{ stat: health(90) }])
})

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
