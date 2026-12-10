import assert from "node:assert/strict"
import test from "node:test"
import type { RankSkill } from "@aov/ui/lib/skill-rank-values"
import { readChangeValues } from "../src/lib/change-values.ts"

const skill: RankSkill = { skillKey: "skill-2-1", kind: "ACTIVE", effects: [] }

test("each level of a shorter cooldown reads as a stronger hero, and an unchanged level says nothing", () => {
  const values = readChangeValues(
    { oldValue: "12", newValue: "12 - 0.4*(rank-1)" },
    skill,
    "Hồi chiêu",
    "vi-VN",
    "lower",
  )
  assert.equal(values.view, "levels")
  assert.deepEqual(values.table?.rows.after, ["12", "11.6", "11.2", "10.8", "10.4", "10"])
  assert.deepEqual(values.table?.rows.effects, [null, "BUFF", "BUFF", "BUFF", "BUFF", "BUFF"])
})

test("more damage at every level reads as stronger, and a field of no clear side leaves the levels unmarked", () => {
  const damage = readChangeValues(
    { oldValue: "100 + 20*(rank-1)", newValue: "120 + 20*(rank-1)" },
    skill,
    "Sát thương",
    "vi-VN",
    "higher",
  )
  assert.deepEqual(damage.table?.rows.effects, Array(6).fill("BUFF"))
  const unclear = readChangeValues({ oldValue: "3", newValue: "2 + 1*(rank-1)" }, skill, "Số cộng dồn", "vi-VN")
  assert.deepEqual(unclear.table?.rows.effects, Array(6).fill(null))
})

test("a formula with a gain per hero level reads it in brackets after the base, as the glossary writes it", () => {
  const passive: RankSkill = { skillKey: "skill-0-1", kind: "PASSIVE", effects: [] }
  const shield = readChangeValues(
    { oldValue: "200 + 100*heroLevel + 1.4*physicalAttack", newValue: "280 + 140*heroLevel + 1.8*physicalAttack" },
    passive,
    "Lá chắn",
    "vi-VN",
    "higher",
  )
  assert.equal(shield.view === "pair" && shield.before, "200 (+100 mỗi cấp tướng) + 140% Công vật lý")
  const english = readChangeValues({ oldValue: "90 + 6*heroLevel + 0.14*magicAttack" }, passive, "Heal", "en-US")
  assert.equal(english.view === "pair" && english.before, "90 (+6 per hero level) + 14% Ability Power")
})
