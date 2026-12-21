import assert from "node:assert/strict"
import test from "node:test"
import {
  blockedShare,
  compareStat,
  mainStatKeys,
  riseAtLevel,
  statOf,
  statReading,
  valueAtLevel,
  type StatPeer,
} from "../src/features/hero/model/hero-stat-analysis.ts"

const hp = (baseValue: number | null, growthPerLevel: number | null = null) => ({
  statKey: "HP",
  baseValue,
  growthPerLevel,
  unit: "POINT",
})
const peers = (values: number[]): StatPeer[] => values.map((value, at) => ({ id: `p${at}`, stats: [hp(value)] }))

test("a stat at a level adds its rise for every level after the first", () => {
  assert.equal(valueAtLevel(hp(3000, 100), 1), 3000)
  assert.equal(valueAtLevel(hp(3000, 100), 15), 4400)
  assert.equal(valueAtLevel(hp(3000), 15), 3000)
})

test("a stat at a level is rounded down to a whole number, as the game shows it", () => {
  assert.equal(valueAtLevel(hp(3377, 257.3), 15), 6979)
  assert.equal(valueAtLevel(hp(3377, 257.3), 7), 4920)
  assert.equal(riseAtLevel(hp(3377, 257.3), 15), 3602)
})

test("a stat counted in percent keeps one decimal at a level", () => {
  const speed = { statKey: "BONUS_ATTACK_SPEED", baseValue: 0, growthPerLevel: 2.7, unit: "PERCENT" }
  assert.equal(valueAtLevel(speed, 15), 37.8)
  assert.equal(statReading(speed, 7), "16.2%")
})

test("a level past the highest reads as the highest", () => {
  assert.equal(valueAtLevel(hp(3000, 100), 20), 4400)
})

test("a stat reads as the game writes it, a percent stat with its sign", () => {
  assert.equal(statReading({ statKey: "ARMOR_PIERCE", baseValue: 0, percentValue: 0 }), "0 | 0%")
  assert.equal(statReading({ statKey: "CRITICAL_CHANCE", baseValue: 0, unit: "PERCENT" }), "0%")
  assert.equal(statReading(hp(3000, 100), 2), "3100")
})

test("armor and magic defense show the share of damage they block, worked out at the level", () => {
  const armor = { statKey: "ARMOR", baseValue: 130, percentValue: 0, growthPerLevel: 21, unit: "POINT" }
  const magic = { statKey: "MAGIC_DEFENSE", baseValue: 80, percentValue: 0, growthPerLevel: 13.5, unit: "POINT" }
  assert.equal(statReading(armor), "130 | 17.8%")
  assert.equal(statReading(armor, 15), "424 | 41.4%")
  assert.equal(statReading(magic), "80 | 11.7%")
  assert.equal(statReading(magic, 15), "269 | 30.9%")
})

test("the share of damage blocked is cut, not rounded, to one decimal", () => {
  assert.equal(blockedShare(166), 21.6)
  assert.equal(blockedShare(150), 20)
  assert.equal(blockedShare(0), 0)
})

test("a hero without its own value of a stat takes the value every hero shares", () => {
  const shared = [{ statKey: "CRITICAL_DAMAGE", baseValue: 200, unit: "PERCENT" }]
  assert.equal(statOf("CRITICAL_DAMAGE", [], shared)?.baseValue, 200)
  assert.equal(statOf("CRITICAL_DAMAGE", [{ statKey: "CRITICAL_DAMAGE", baseValue: null }], shared)?.baseValue, 200)
  assert.equal(statOf("HP", [hp(3000)], shared)?.baseValue, 3000)
})

test("a value is placed among the other heroes with its rank, range and standing", () => {
  const found = compareStat("HP", hp(3500), peers([3000, 3100, 3200, 3300, 3400]), undefined)
  assert.deepEqual(
    { standing: found?.standing, place: found?.place, total: found?.total, min: found?.min, max: found?.max },
    { standing: "HIGHEST", place: 1, total: 6, min: 3000, max: 3500 },
  )
  assert.equal(compareStat("HP", hp(3250), peers([3000, 3100, 3200, 3300, 3400]), undefined)?.standing, "MIDDLE")
  assert.equal(compareStat("HP", hp(3050), peers([3000, 3100, 3200, 3300, 3400, 3500]), undefined)?.standing, "LOW")
})

test("too few heroes give no comparison, and one value for all says so", () => {
  assert.equal(compareStat("HP", hp(3000), peers([3100, 3200]), undefined), undefined)
  assert.equal(compareStat("HP", hp(3000), peers([3000, 3000, 3000, 3000, 3000]), undefined)?.standing, "SAME")
})

test("heroes with the same value share a place, and say how many they are", () => {
  const found = compareStat("HP", hp(3000), peers([3000, 3000, 3200, 3300, 3400]), undefined)
  assert.deepEqual(
    { place: found?.place, tied: found?.tied, standing: found?.standing },
    { place: 4, tied: 2, standing: "LOWEST" },
  )
})

test("a hero without a resource does not use one, and such heroes stay out of the resource comparison", () => {
  const mana = (baseValue: number) => ({ statKey: "MAX_RESOURCE", baseValue })
  const others = [0, 400, 500, 600, 700, 800].map((value, index) => ({ id: `m${index}`, stats: [mana(value)] }))
  assert.equal(compareStat("MAX_RESOURCE", mana(0), others, undefined)?.standing, "UNUSED")
  const found = compareStat("MAX_RESOURCE", mana(400), others, undefined)
  assert.deepEqual(
    { min: found?.min, total: found?.total, standing: found?.standing },
    { min: 400, total: 6, standing: "LOWEST" },
  )
})

test("heroes are compared at the chosen level", () => {
  const growing = [{ id: "g", stats: [hp(2000, 300)] }, ...peers([3000, 3100, 3200, 3300])]
  assert.equal(compareStat("HP", hp(3000), growing, undefined, 1)?.min, 2000)
  assert.equal(compareStat("HP", hp(3000), growing, undefined, 15)?.max, 6200)
})

test("the overview leaves out the damage a hero does not deal and a damage stat at nothing", () => {
  const values: Record<string, number> = { HP: 1, ATTACK_DAMAGE: 1, ABILITY_POWER: 0, ARMOR: 1, MAGIC_DEFENSE: 1 }
  const valueOf = (key: string) => values[key]
  assert.deepEqual(mainStatKeys(["MAGE"], valueOf), ["HP", "ARMOR", "MAGIC_DEFENSE"])
  assert.deepEqual(mainStatKeys(["FIGHTER"], valueOf), ["HP", "ATTACK_DAMAGE", "ARMOR", "MAGIC_DEFENSE"])
})
