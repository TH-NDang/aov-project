import assert from "node:assert/strict"
import { test } from "node:test"
import { blowOf, lifeOf, lifeRead, shotOn, wearOn } from "../src/lib/map-strength.ts"
import { CANNON, CROSSBOW, MELEE, RANGED, SUPER } from "../src/lib/map-waves.ts"

const side = { middle: false }
const middle = { middle: true }
const at = (minutes, seconds = 0) => minutes * 60 + seconds
const within = (value, read, share) => assert.ok(Math.abs(value / read - 1) <= share, `${value} is not about ${read}`)

test("every kind of soldier has the life its panel showed in training mode", () => {
  for (const [code, lane, time, life] of [
    [MELEE, side, at(2), 2210],
    [MELEE, side, at(9), 3190],
    [MELEE, side, at(15, 10), 5000],
    [MELEE, middle, at(0, 34), 1600],
    [RANGED, side, at(5, 30), 2227],
    [RANGED, side, at(15, 15), 4125],
    [RANGED, middle, at(0, 38), 1320],
    [CROSSBOW, side, at(5, 4), 4339],
    [CANNON, side, at(9), 6380],
    [CANNON, side, at(15, 20), 10000],
    [SUPER, side, at(10), 8741],
    [SUPER, side, at(13), 10237],
  ])
    within(lifeOf(code, lane, time), life, 0.02)
})

test("a blow takes as much as the life bars lost in training mode", () => {
  for (const [by, on, lane, time, least, most] of [
    [MELEE, MELEE, middle, at(0, 40), 0.05, 0.08],
    [RANGED, MELEE, middle, at(0, 40), 0.12, 0.13],
    [RANGED, RANGED, middle, at(0, 55), 0.14, 0.17],
    [CROSSBOW, CROSSBOW, side, at(5, 30), 0.06, 0.1],
    [CANNON, CANNON, side, at(8, 40), 0.09, 0.11],
  ]) {
    const taken = blowOf(by, on, lane, time)
    assert.ok(taken >= least && taken <= most, `${by} takes ${taken} from ${on}`)
  }
})

test("a tower fells a ranged soldier of the middle lane with a handful of shots, and needs more for the others", () => {
  assert.equal(Math.ceil(1 / shotOn(RANGED, middle, at(3, 45))), 4)
  assert.ok(shotOn(MELEE, side, at(5)) < shotOn(RANGED, side, at(5)))
  assert.ok(shotOn(CANNON, side, at(9)) < shotOn(MELEE, side, at(9)))
})

test("a blow takes from a tower of 6500 lives what its panel showed in training mode", () => {
  const tower = { object: { glyph: "TOWER" } }
  within(wearOn(RANGED, tower, at(3, 42)) * 6500, 44, 0.05)
  within(wearOn(CROSSBOW, tower, at(8, 20)) * 6500, 326, 0.05)
})

test("only the life of an outer tower has been read, that of the others is said to be unknown", () => {
  assert.equal(lifeRead({ object: { code: "tru-ngoai" } }), 6500)
  assert.equal(lifeRead({ object: { code: "tru-trong" } }), null)
})
