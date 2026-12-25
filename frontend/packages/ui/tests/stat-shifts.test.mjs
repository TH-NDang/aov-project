import assert from "node:assert/strict"
import { test } from "node:test"
import { shiftTone, statShifts } from "../src/lib/stat-shifts.ts"

const health = (value) => ({ key: "max-health", value, unit: null })
const shifts = (now, before) => statShifts(now, before, (stat) => stat.key)
const lifesteal = { key: "physical-lifesteal", value: 1, unit: "%" }

test("a raised figure keeps its old figure beside it and reads as a rise", () => {
  const [line] = shifts([health(90)], [health(75)])
  assert.deepEqual(line, { stat: health(90), was: 75 })
  assert.equal(shiftTone(line), "up")
})

test("a lowered figure reads as a fall", () => {
  assert.equal(shiftTone(shifts([health(60)], [health(75)])[0]), "down")
})

test("a stat the version left alone carries no old figure", () => {
  assert.deepEqual(shifts([health(75), lifesteal], [health(70), lifesteal])[1], { stat: lifesteal })
})

test("a swapped stat shows the one taken off right above the one that replaced it", () => {
  const armor = { key: "armor", value: 1.5, unit: null }
  const magicDefense = { key: "magic-defense", value: 1.2, unit: null }
  assert.deepEqual(shifts([lifesteal, armor], [lifesteal, magicDefense]), [
    { stat: lifesteal },
    { stat: magicDefense, removed: true },
    { stat: armor, added: true },
  ])
})

test("without what was there before, the lines are the stats alone", () => {
  assert.deepEqual(shifts([health(90)], undefined), [{ stat: health(90) }])
})
