import assert from "node:assert/strict"
import { test } from "node:test"
import { blowOf, HERO_BLOW, lifeOf, shotOn, wearOn, wholeLife } from "../src/lib/map-strength.ts"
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

/** A tower or a base by the name the map gives it. */
const building = (code) => ({ object: { code } })
const [outer, middleTower, inner, base] = ["tru-ngoai", "tru-giua", "tru-trong", "nha-chinh"].map(building)

test("a tower fells a ranged soldier of the middle lane with a handful of shots, and needs more for the others", () => {
  assert.equal(Math.ceil(1 / shotOn(RANGED, middle, at(3, 45), outer)), 4)
  assert.ok(shotOn(MELEE, side, at(5), outer) < shotOn(RANGED, side, at(5), outer))
  assert.ok(shotOn(CANNON, side, at(9), outer) < shotOn(MELEE, side, at(9), outer))
})

test("a shot of an outer tower takes as much as the life bars lost in training mode", () => {
  for (const [on, time, least, most] of [
    [MELEE, at(6, 38), 0.14, 0.17],
    [CROSSBOW, at(5, 20), 0.08, 0.12],
  ]) {
    const taken = shotOn(on, side, time, outer)
    assert.ok(taken >= least && taken <= most, `a shot takes ${taken} from ${on}`)
  }
})

test("the towers and the base have the attack their panel showed in training mode, which stops growing at 5:30", () => {
  const attack = (by, time) => (shotOn(MELEE, side, time, by) * lifeOf(MELEE, side, time)) / (600 / 800)
  for (const [by, time, read] of [
    [outer, at(0, 59), 510],
    [outer, at(1), 522],
    [outer, at(3, 3), 573],
    [outer, at(10, 11), 637],
    [middleTower, at(1, 30), 535],
    [middleTower, at(12, 32), 637],
    [inner, at(1, 58), 735],
    [inner, at(4, 13), 822],
    [inner, at(13, 4), 875],
    [base, at(3, 19), 675],
    [base, at(5, 18), 735],
  ])
    within(attack(by, time), read, 0.003)
})

test("a blow takes from an outer tower what its panel showed in training mode", () => {
  within(wearOn(RANGED, outer, at(3, 42)) * 6500, 44, 0.05)
  within(wearOn(CROSSBOW, outer, at(8, 20)) * 6500, 326, 0.05)
})

test("a super soldier takes from an outer tower about what its bar lost late in training mode, more than a hero may", () => {
  for (const [time, read] of [
    [at(17, 23), 1136],
    [at(21, 1), 1416],
  ])
    within(wearOn(SUPER, outer, time) * 6500, read, 0.1)
  assert.ok(wearOn(SUPER, outer, at(17, 23)) * 6500 > HERO_BLOW)
})

test("only the outer towers take less before 4:00", () => {
  const grows = (on) => wearOn(MELEE, on, at(4)) / wearOn(MELEE, on, at(3, 50))
  assert.ok(grows(outer) > 2)
  assert.ok(grows(inner) < 1.1)
})

test("every tower and the base have the life their panel showed in training mode", () => {
  assert.deepEqual([outer, middleTower, inner, base].map(wholeLife), [6500, 7750, 9000, 9000])
})
