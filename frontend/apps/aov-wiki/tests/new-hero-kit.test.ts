import assert from "node:assert/strict"
import test from "node:test"
import type { PublicSkill } from "../src/lib/hero-api.ts"
import { kitCooldown, kitWords, newHeroKit, toldByKit } from "../src/lib/new-hero-kit.ts"

const skill = (skillKey: string, displayOrder: number, more: Partial<PublicSkill> = {}): PublicSkill => ({
  skillKey,
  displayOrder,
  kind: skillKey.startsWith("skill-0") ? "PASSIVE" : "ACTIVE",
  name: skillKey,
  ...more,
})
const timed = (metadata: object) => ({ effects: [{ effectType: "SOURCE_SNAPSHOT", metadata }] })
const table = (...values: string[]) => ({ levelTable: { rows: [{ label: "Hồi chiêu", display_values: values }] } })

test("a hero of one form has one skill a slot, with what it turns into under it", () => {
  const { forms, slots } = newHeroKit([
    skill("skill-0-1", 0),
    skill("skill-1-1", 1, { formKey: "Thường", variantKind: "ENHANCED" }),
    skill("skill-1-2", 2, { formKey: "Cường hóa", variantKind: "ENHANCED" }),
  ])
  assert.deepEqual(forms, [])
  assert.deepEqual(
    slots.map(({ faces, upgrades }) => [faces, upgrades].map((held) => held.map((one) => one.skillKey))),
    [
      [["skill-0-1"], []],
      [["skill-1-1"], ["skill-1-2"]],
    ],
  )
})

test("a hero of two forms has a skill of each form a slot, and one alone where both share it", () => {
  const human = { formKey: "Người", variantKind: "FORM" as const }
  const beast = { formKey: "Báo tuyết", variantKind: "FORM" as const, condition: "Sau chiêu 3" }
  const { forms, slots } = newHeroKit([
    skill("skill-0-1", 0),
    skill("skill-1-1", 1, human),
    skill("skill-1-2", 2, beast),
    skill("skill-2-1", 3, human),
    skill("skill-2-2", 4, beast),
  ])
  assert.deepEqual(
    forms.map(({ name, condition }) => [name, condition]),
    [
      ["Người", null],
      ["Báo tuyết", "Sau chiêu 3"],
    ],
  )
  assert.deepEqual(
    slots.map(({ faces }) => faces.map((one) => one.skillKey)),
    [["skill-0-1"], ["skill-1-1", "skill-1-2"], ["skill-2-1", "skill-2-2"]],
  )
})

test("a cooldown runs over the ranks, falls back to the printed one, and is left out when the game prints zero", () => {
  assert.equal(kitCooldown(skill("skill-1-1", 1, timed(table("7.5", "7.2", "6")))), "7.5s → 6s")
  assert.equal(kitCooldown(skill("skill-1-1", 1, timed({ cooldown: { display: "H.chiêu: 8s", value: 8 } }))), "8s")
  assert.equal(kitCooldown(skill("skill-1-1", 1, timed({ cooldown: { display: "<b>H.chiêu: 5s</b>" } }))), "5s")
  assert.equal(kitCooldown(skill("skill-3-1", 3, timed(table("0", "0", "0")))), null)
  assert.equal(kitCooldown(skill("skill-0-1", 0)), null)
})

test("the words of a skill drop the game's colours and the brackets around the names of other skills", () => {
  assert.equal(
    kitWords("Gây 20<color=#9C71E3> (+4%Công phép)</color> và giảm hồi chiêu của <Bộc phá hắc ám>"),
    "Gây 20 (+4%Công phép) và giảm hồi chiêu của Bộc phá hắc ám",
  )
})

test("only a note that retells a skill of the kit is left to the kit", () => {
  const skills = [skill("skill-0-1", 0), skill("skill-1-1", 1)]
  const note = (more: object) => ({ id: "1", type: "HERO_MECHANIC_CHANGE", ...more })
  assert.equal(toldByKit(note({ mechanicKey: "Nội tại" }), skills), true)
  assert.equal(toldByKit(note({ mechanicKey: "Chiêu 1" }), skills), true)
  assert.equal(toldByKit(note({ mechanicKey: "Giá bán" }), skills), false)
  assert.equal(toldByKit(note({ type: "HERO_SKILL_CHANGE", skillKey: "skill-1-1" }), skills), false)
})
