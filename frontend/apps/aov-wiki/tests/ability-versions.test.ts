import assert from "node:assert/strict"
import { test } from "node:test"
import { kitEntries } from "../../../packages/ui/src/lib/skill-variants.ts"
import type { SkillTextLine } from "../../../packages/ui/src/lib/skill-text.ts"
import { splitByStates } from "../src/features/hero/model/ability-states.ts"
import { abilityVersions } from "../src/features/hero/model/ability-versions.ts"
import type { PublicSkill } from "../src/lib/hero-api.ts"

const skill = (skillKey: string, description: string, more: Partial<PublicSkill> = {}): PublicSkill => ({
  skillKey,
  kind: "ACTIVE",
  displayOrder: 0,
  name: "Name",
  description,
  ...more,
})
const read = (...skills: PublicSkill[]) => {
  const kit = kitEntries(skills)
  assert.equal(kit.length, 1)
  return abilityVersions(kit[0]!, kit, "en-US")
}
const words = (lines: SkillTextLine[] | null) =>
  (lines ?? []).map((line) => (line.lead ? `${line.lead}: ${line.text}` : line.text))

test("forms with texts close to each other mark the words that differ, on the later one", () => {
  const of = (type: string) => `Dashes forward and deals 200 ${type} damage to every enemy in the way.`
  const { versions, oneName, oneText, intro } = read(
    skill("skill-1-1", of("physical"), { formKey: "Cận chiến", variantKind: "FORM", condition: "At first" }),
    skill("skill-1-2", of("magic"), { formKey: "Đánh xa", variantKind: "FORM", condition: "After the ultimate" }),
  )
  assert.deepEqual([oneName, oneText, intro], [true, false, null])
  assert.deepEqual(
    versions.map((version) => [version.label, version.when, version.echo]),
    [
      ["Melee", "At first", false],
      ["Ranged", "After the ultimate", false],
    ],
  )
  assert.equal(words(versions[0]!.lines).join("\n"), of("physical"))
  assert.equal(words(versions[1]!.lines).join("\n"), of("<mark>magic</mark>"))
})

test("a text shared by all versions stands once, with nothing marked", () => {
  const { versions, oneText } = read(
    skill("skill-2-1", "Slows enemies for 2 seconds.", { formKey: "Khởi đầu", variantKind: "ENHANCED" }),
    skill("skill-2-2", "Slows enemies for 2 seconds.", { formKey: "Cường hóa", variantKind: "ENHANCED" }),
  )
  assert.equal(oneText, true)
  assert.deepEqual(
    versions.map((version) => words(version.lines)),
    [["Slows enemies for 2 seconds."], ["Slows enemies for 2 seconds."]],
  )
})

test("a shared text that names every version in turn is divided among them", () => {
  const text = "Melee: Strikes three times.\nEach hit heals 50 HP.\nRanged: Throws three blades."
  const { versions, oneText } = read(
    skill("skill-1-1", text, { formKey: "Cận chiến", variantKind: "FORM" }),
    skill("skill-1-2", text, { formKey: "Đánh xa", variantKind: "FORM" }),
  )
  assert.equal(oneText, false)
  assert.deepEqual(
    versions.map((version) => words(version.lines)),
    [["Strikes three times.", "Each hit heals 50 HP."], ["Throws three blades."]],
  )
})

test("a state shows the ability's own line as it reads today, and the ability no longer repeats it", () => {
  const { versions } = read(
    skill("skill-1-1", "Slashes ahead for 210 physical damage.\nThe third cast knocks enemies up for 0.75 seconds;", {
      stateIcons: [
        {
          assetId: "third",
          label: "Lần 3",
          condition: "After two casts",
          effect: "The third cast knocks enemies up for 0.5 seconds.",
        },
      ],
    }),
  )
  assert.deepEqual(
    versions.map((version) => [version.label, version.when, words(version.lines)]),
    [
      ["Normal", null, ["Slashes ahead for 210 physical damage."]],
      ["Third cast", "After two casts", ["The third cast knocks enemies up for 0.75 seconds."]],
    ],
  )
})

test("of two lines in the same words, the state takes the one with its own figures, also after a patch", () => {
  const line = (lead: string | null, text: string) => ({ lead, text, detail: false }) as SkillTextLine
  const { byState, rest } = splitByStates(
    [
      line(null, "Throws 2 blades, dealing 340 magic damage."),
      line("Enhanced", "Throws 4 blades, dealing 340 magic damage."),
    ],
    [{ effect: "Throws 4 blades, dealing 325 magic damage." }],
  )
  assert.deepEqual(byState.map(words), [["Throws 4 blades, dealing 340 magic damage."]])
  assert.deepEqual(words(rest), ["Throws 2 blades, dealing 340 magic damage."])
})

test("a line that stands without its name begins with a capital", () => {
  const { byState } = splitByStates(
    [{ lead: "At 25 stacks", text: "<b>every</b> attack hits an area.", detail: false } as SkillTextLine],
    [{ effect: "every attack hits an area." }],
  )
  assert.deepEqual(byState[0]![0]!.text, "<b>Every</b> attack hits an area.")
})

test("what the text does not say is shown as the editor wrote it", () => {
  const { byState, rest } = splitByStates(
    [{ lead: null, text: "Deals 300 magic damage.", detail: false } as SkillTextLine],
    [{ effect: "Can be cast again at once." }],
  )
  assert.deepEqual(byState.map(words), [["Can be cast again at once."]])
  assert.equal(rest.length, 1)
})

test("a state that keeps the picture and has words of its own leaves the rest to all states", () => {
  const { intro, versions } = read(
    skill("skill-1-1", "Thrusts and dashes to the target.\nOn the lane: Gains a shield.\nIn the river: Moves faster.", {
      stateIcons: [
        { assetId: null, label: "Trên đường", condition: "On the lane", effect: "Gains a shield." },
        { assetId: "river", label: "Dưới sông", condition: "In the river", effect: "Moves faster." },
      ],
    }),
  )
  assert.deepEqual(words(intro), ["Thrusts and dashes to the target."])
  assert.deepEqual(
    versions.map((version) => [version.label, words(version.lines)]),
    [
      ["On the lane", ["Gains a shield."]],
      ["In the river", ["Moves faster."]],
    ],
  )
})

test("a state that keeps the picture and has no words only names the ability", () => {
  const { intro, versions } = read(
    skill("skill-1-1", "Shoots an arrow.", {
      stateIcons: [
        { assetId: "near", label: "Cận chiến", condition: "Close to the enemy", effect: null },
        { assetId: null, label: "Đánh xa", condition: "Away from the enemy", effect: null },
      ],
    }),
  )
  assert.equal(intro, null)
  assert.deepEqual(
    versions.map((version) => [version.label, version.when, words(version.lines)]),
    [
      ["Ranged", "Away from the enemy", ["Shoots an arrow."]],
      ["Melee", "Close to the enemy", []],
    ],
  )
})
