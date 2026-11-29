import assert from "node:assert/strict"
import test from "node:test"
import { changeSkillKey, type HeroChangeItem } from "../src/lib/wiki-change-format.ts"
import type { PublicSkill } from "../src/lib/hero-api.ts"

const skills: PublicSkill[] = ["skill-0-1", "skill-1-1", "skill-2-1", "skill-2-2", "skill-3-1"].map(
  (skillKey, displayOrder) => ({ skillKey, kind: skillKey.startsWith("skill-0") ? "PASSIVE" : "ACTIVE", displayOrder }),
)

const mechanic = (mechanicKey: string): HeroChangeItem => ({
  id: mechanicKey,
  type: "HERO_MECHANIC_CHANGE",
  mechanicKey,
  description: "Hiệu ứng mới",
})

test("a mechanic note named the way the patch notes name a skill sits with that skill", () => {
  // Rouie's skill 3 note and Valhein's passive note in the 26/11/2026 update had no skill key of their own.
  assert.equal(changeSkillKey(mechanic("Chiêu 3"), skills), "skill-3-1")
  assert.equal(changeSkillKey(mechanic("Nội tại"), skills), "skill-0-1")
  assert.equal(changeSkillKey(mechanic("chiêu 2"), skills), "skill-2-1")
})

test("a note with its own skill key keeps it", () => {
  const change: HeroChangeItem = { id: "a", type: "HERO_SKILL_CHANGE", skillKey: "skill-2-2", fieldKey: "shield" }
  assert.equal(changeSkillKey(change, skills), "skill-2-2")
})

test("a note about something else, or a hero without skills, stays apart", () => {
  assert.equal(changeSkillKey(mechanic("Hiệu ứng nảy"), skills), undefined)
  assert.equal(changeSkillKey(mechanic("Chiêu 3"), []), undefined)
  assert.equal(changeSkillKey({ id: "b", type: "HERO_OTHER_CHANGE", mechanicKey: "Chiêu 1" }, skills), undefined)
})
