import assert from "node:assert/strict"
import { test } from "node:test"
import { arcanaMisfit, buildFitText, buildFitWarnings, itemMisfit } from "../src/lib/build-fit.ts"

const kit = (roles, facts = {}) => ({
  id: "hero",
  code: "hero",
  roles,
  attackScaling: [],
  magicScaling: [],
  physicalDamage: [],
  magicDamage: [],
  trueDamage: [],
  ...facts,
})
const skills = (n) => Array.from({ length: n }, (_, i) => `skill-${i + 1}-1`)
const tank = kit(["SUPPORT", "TANK"], { attackScaling: skills(3), physicalDamage: skills(3) })
const mage = kit(["MAGE"], { magicScaling: skills(4), magicDamage: skills(4) })
const marksman = kit(["MARKSMAN"], { attackScaling: skills(4), physicalDamage: skills(4) })
const hpTank = kit(["TANK", "WARRIOR"], { physicalDamage: skills(3) })
const mixedTank = kit(["TANK", "WARRIOR"], {
  attackScaling: skills(4),
  physicalDamage: skills(2),
  magicDamage: skills(2),
})

const stat = (key, value) => ({ key, value, unit: null })
const item = (stats, more = {}) => ({
  tier: 3,
  categoryCode: "cong",
  stats: stats.map(([k, v]) => stat(k, v)),
  ...more,
})
const critSword = item([["physical-attack", 100]], {
  effects: [{ key: "crit", activation: "PASSIVE", grants: [{ stat: "critical-chance", value: 25 }] }],
})
const magicBook = item([["magic-attack", 180]], { categoryCode: "phep" })
const magicArmor = item(
  [
    ["magic-attack", 80],
    ["max-health", 1200],
  ],
  { categoryCode: "phep" },
)
const magicBoots = item([["magic-penetration", 75]], { tier: 2, categoryCode: "toc-chay" })
const longSword = item([["physical-attack", 20]], { tier: 2 })
const ward = item([["magic-attack", 120]], { categoryCode: "phep" })

test("a tank is warned of critical chance even on an item whose attack damage it uses", () => {
  assert.deepEqual(itemMisfit(tank, "thanh-kiem", critSword), { stat: "critical-chance", reason: "TANK_CRIT" })
})

test("a mage is warned of critical chance", () => {
  assert.deepEqual(itemMisfit(mage, "thanh-kiem", critSword), { stat: "critical-chance", reason: "MAGIC_HERO" })
})

test("a marksman takes critical chance without a warning", () => {
  assert.equal(itemMisfit(marksman, "thanh-kiem", critSword), null)
})

test("an item whose damage stats the hero cannot use is out of place", () => {
  assert.deepEqual(itemMisfit(marksman, "sach", magicBook), { stat: "magic-attack", reason: "NO_MAGIC_SCALING" })
})

test("a magic item that gives more health than damage suits a tank", () => {
  assert.equal(itemMisfit(hpTank, "giap", magicArmor), null)
})

test("a support may go magic whatever its kit", () => {
  assert.equal(itemMisfit(kit(["SUPPORT", "TANK"], { physicalDamage: skills(2) }), "sach", magicBook), null)
})

test("a hero that deals magic damage may take magic penetration boots", () => {
  assert.equal(itemMisfit(mixedTank, "giay-phu-thuy", magicBoots), null)
})

test("items bought for their effect are never judged by their stats", () => {
  assert.equal(itemMisfit(marksman, "qua-cau-bang-suong", ward), null)
})

test("a part bought on the way to a finished item is not judged", () => {
  assert.equal(itemMisfit(mage, "kiem-dai", longSword), null)
})

test("an item held three times is flagged and twice is not", () => {
  const items = (n) => Array.from({ length: n }, () => "sach")
  const repeated = (n) => buildFitWarnings({ kit: mage, items: items(n), itemOf: () => magicBook })
  assert.deepEqual(repeated(2), [])
  assert.deepEqual(repeated(3), [{ kind: "REPEATED", key: "REPEATED:sach", code: "sach", count: 3 }])
})

test("only the main stat of an arcana counts, so attack speed with some critical chance suits a mage", () => {
  const speed = { stats: [stat("attack-speed", 1), stat("critical-chance", 0.5)] }
  assert.equal(arcanaMisfit(mage, speed), null)
})

test("an arcana whose main stat the hero cannot use is flagged", () => {
  const power = { stats: [stat("magic-attack", 5.3)] }
  assert.deepEqual(arcanaMisfit(marksman, power), { stat: "magic-attack", reason: "NO_MAGIC_SCALING" })
})

const groups = { rung: { categoryCode: "di-rung", tier: 3 }, tro: { categoryCode: "phu-tro", tier: 3 } }
const itemOf = (code) => groups[code] ?? item([["physical-attack", 100]])
const kinds = (input) => buildFitWarnings({ kit: marksman, itemOf, ...input }).map((warning) => warning.kind)

test("a jungle item without Punish is flagged", () => {
  assert.deepEqual(kinds({ items: ["rung", "a"], spellCode: "toc-bien" }), ["JUNGLE_SPELL"])
})

test("Punish in a full build without a jungle item is flagged", () => {
  assert.deepEqual(kinds({ items: ["a", "b", "c", "d", "e", "f"], spellCode: "trung-tri" }), ["SPELL_JUNGLE"])
  assert.deepEqual(kinds({ items: ["a", "b", null], spellCode: "trung-tri" }), [])
})

test("a jungle item beside a support item is flagged", () => {
  assert.deepEqual(kinds({ items: ["rung", "tro"] }), ["JUNGLE_SUPPORT"])
})

test("without the hero's kit only the rules about the build itself run", () => {
  const warnings = buildFitWarnings({ kit: null, items: ["sach", "sach", "sach"], itemOf: () => magicBook })
  assert.deepEqual(
    warnings.map((warning) => warning.kind),
    ["REPEATED"],
  )
})

test("a warning reads as one sentence in Vietnamese or English", () => {
  const [warning] = buildFitWarnings({ kit: marksman, items: ["sach"], itemOf: () => magicBook })
  const names = { hero: "Lindis", item: () => "Thập tự kiếm", arcana: () => "" }
  assert.equal(buildFitText(warning, names), "Thập tự kiếm cho Công phép, chiêu của Lindis không tăng theo Công phép.")
  assert.equal(
    buildFitText(warning, names, "en-US"),
    "Thập tự kiếm gives Ability Power, no skill of Lindis grows with Ability Power.",
  )
})

test("a part named after the stat it gives does not say the stat twice", () => {
  const tank = kit(["TANK", "SUPPORT"], { attackScaling: ["s1"], physicalDamage: ["s1"] })
  const crit = { color: "RED", stats: [{ key: "critical-chance", value: 1.6, unit: "%" }] }
  const [warning] = buildFitWarnings({
    kit: tank,
    items: [],
    itemOf: () => undefined,
    arcana: [{ code: "do" }],
    arcanaOf: () => crit,
  })
  const names = { hero: "Mina", item: () => "", arcana: () => "Đỏ III Tỷ lệ chí mạng" }
  assert.equal(buildFitText(warning, names), "Đỏ III Tỷ lệ chí mạng: ít tác dụng với đỡ đòn.")
})
