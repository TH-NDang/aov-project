import assert from "node:assert/strict"
import { test } from "node:test"
import {
  changeEffect,
  changeMovement,
  fieldPolarity,
  labelContradictsNumbers,
  labelPolarity,
  movementTone,
  rankCellEffects,
  valueDirection,
} from "../src/lib/change-direction.ts"

test("a shorter cooldown at every rank is a buff even though its number went down", () => {
  const change = { skillKey: "skill-2-1", fieldKey: "cooldownSeconds", oldValue: "12", newValue: "12 - 0.4*(rank-1)" }
  assert.deepEqual(changeMovement(change), { direction: "down", effect: "BUFF" })
})

test("a cooldown that grows is a nerf", () => {
  assert.equal(
    changeEffect({
      skillKey: "skill-3-1",
      fieldKey: "cooldownSeconds",
      oldValue: "50 - 5*(rank-1)",
      newValue: "55 - 5*(rank-1)",
    }),
    "NERF",
  )
})

test("a lower mana cost is a buff and a higher one a nerf", () => {
  assert.equal(changeEffect({ skillKey: "skill-1-1", fieldKey: "energyCost", oldValue: "75", newValue: "60" }), "BUFF")
  assert.equal(changeEffect({ skillKey: "skill-2-1", fieldKey: "energyCost", oldValue: "30", newValue: "40" }), "NERF")
})

test("more damage at every rank and in every stat share is a buff", () => {
  const change = {
    skillKey: "skill-2-2",
    fieldKey: "physicalDamage",
    oldValue: "130 + 20*(rank-1) + 0.68*physicalAttack",
    newValue: "140 + 28*(rank-1) + 0.75*physicalAttack",
  }
  assert.deepEqual(changeMovement(change), { direction: "up", effect: "BUFF" })
})

test("damage that rises at high ranks but falls at the first is stronger in one part and weaker in another", () => {
  const change = {
    skillKey: "skill-1-1",
    fieldKey: "magicDamage",
    oldValue: "500 + 70*(rank-1) + 0.75*magicAttack",
    newValue: "480 + 96*(rank-1) + 0.8*magicAttack",
  }
  assert.deepEqual(changeMovement(change), { direction: "mixed", effect: "MIXED" })
})

test("a base that grows while a stat share shrinks is mixed", () => {
  assert.equal(valueDirection("140 + 5/cấp + 0.55 công phép", "160 + 10/cấp + 0.5 công phép", 1), "mixed")
})

test("a passive reads a bare per-level growth by hero level and compares across the levels", () => {
  assert.equal(
    valueDirection("200 + 100*heroLevel + 1.4*physicalAttack", "280 + 140*heroLevel + 1.8*physicalAttack", 1),
    "up",
  )
  assert.equal(valueDirection("180 + 20/cấp + 0.35 công phép", "155 + 22/cấp + 0.35 công phép", 1), "mixed")
})

test("a range runs from the first rank to the last", () => {
  assert.equal(valueDirection("30", "40–30", 3), "up")
  assert.equal(
    changeEffect({ skillKey: "skill-3-1", fieldKey: "cooldownSeconds", oldValue: "30", newValue: "40–30" }),
    "NERF",
  )
})

test("a percentage compares with a percentage and bracketed growth reads as a term", () => {
  assert.equal(valueDirection("15% (+2% mỗi cấp chiêu)", "10% (+2% mỗi cấp chiêu)"), "down")
  assert.equal(
    valueDirection(
      "45 (+6/cấp chiêu) + 0.3 công vật lý + 0.1 giáp",
      "50 (+10/cấp chiêu) + 0.4 công vật lý + 0.15 giáp",
    ),
    "up",
  )
})

test("values that count different things or cannot be read give no direction", () => {
  assert.equal(valueDirection("40", "40%"), null)
  assert.equal(valueDirection("20%, kéo dài 1 giây", "6% mỗi lần trúng"), null)
  assert.equal(valueDirection("Không", "Có"), null)
  assert.equal(changeMovement({ fieldKey: "magicDamage", oldValue: "300", newValue: "300" }), null)
})

test("fields that help as they shrink are told apart from those that help as they grow", () => {
  for (const key of [
    "cooldownSeconds",
    "skill_3.cooldownSeconds",
    "energyCost",
    "healthCostPercent",
    "chargeSeconds",
    "selfSlow",
  ])
    assert.equal(fieldPolarity(key), "lower", key)
  for (const key of [
    "magicDamage",
    "heal",
    "shield",
    "stunSeconds",
    "skill1CooldownReduction",
    "cooldownRefundPercent",
    "slowPercent",
    "COOLDOWN_REDUCTION",
    "HP",
  ])
    assert.equal(fieldPolarity(key), "higher", key)
  for (const key of ["stackLimit", "detectionRadius", "maxDamagePerHit", "somethingNew"])
    assert.equal(fieldPolarity(key), null, key)
})

test("a level table row named in words says which side helps", () => {
  assert.equal(labelPolarity("Hồi chiêu"), "lower")
  assert.equal(labelPolarity("Năng lượng tiêu hao"), "lower")
  assert.equal(labelPolarity("Giảm hồi chiêu"), "higher")
  assert.equal(labelPolarity("Sát thương vật lý"), "higher")
  assert.equal(labelPolarity("Ghi chú"), null)
})

test("a label is caught only when it says the opposite of the numbers", () => {
  const shorter = { skillKey: "skill-2-1", fieldKey: "cooldownSeconds", oldValue: "10", newValue: "8" }
  assert.equal(labelContradictsNumbers({ ...shorter, changeKind: "NERF" }), "BUFF")
  assert.equal(labelContradictsNumbers({ ...shorter, changeKind: "BUFF" }), null)
  assert.equal(labelContradictsNumbers({ ...shorter, changeKind: "ADJUSTMENT" }), null)
})

test("a mixed or unreadable field keeps the editor's own buff or nerf colour", () => {
  assert.equal(movementTone({ effect: "NERF" }, "BUFF"), "NERF")
  assert.equal(movementTone({ effect: "MIXED" }, "BUFF"), "BUFF")
  assert.equal(movementTone({ effect: null }, "REWORK"), "ADJUSTMENT")
})

test("each rank of a cooldown table says whether its new number helps", () => {
  assert.deepEqual(rankCellEffects(["12", "12", "12"], ["12", "11.6", "13"], "lower"), [null, "BUFF", "NERF"])
  assert.deepEqual(rankCellEffects(["450 + 0.9 × Công phép"], ["500 + 0.9 × Công phép"], "higher"), ["BUFF"])
})
