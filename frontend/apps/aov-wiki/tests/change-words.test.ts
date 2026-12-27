import assert from "node:assert/strict"
import test from "node:test"
import { changesAbility } from "../src/lib/ability-changes.ts"
import { readChangeValues } from "../src/lib/change-values.ts"
import { heroNoteGroups, type NoteLine } from "../src/lib/patch-note-lines.ts"
import { readerWords } from "../src/lib/wiki-change-format.ts"

const line: NoteLine = {
  id: "1",
  type: "HERO_MECHANIC_CHANGE",
  changeKind: "REWORK",
  mechanicKey: "Đánh thường",
  description: "Đòn đánh thứ ba có thể xuyên mục tiêu.",
  translation: { mechanicKey: "Normal attack", description: "The third hit can pierce its target." },
}

test("a line reads in the reader's words, and keeps the recorded ones to tell what kind of change it is", () => {
  assert.deepEqual(readerWords(line), {
    mechanic: "Normal attack",
    description: "The third hit can pierce its target.",
  })
  // The name of a mechanic is one word in some languages, which must not pass for a code.
  assert.equal(
    readerWords({ mechanicKey: "Nội tại", description: null, translation: { mechanicKey: "Passive" } }).mechanic,
    "Passive",
  )
  assert.equal(changesAbility(line), true)
})

test("a line without a translation reads as recorded, and a code stays no name", () => {
  assert.deepEqual(readerWords({ mechanicKey: "self-heal", description: "Hồi máu nhiều hơn." }), {
    mechanic: null,
    description: "Hồi máu nhiều hơn.",
  })
})

test("a value written in words reads as its translation, and one the page can read is worded by the page", () => {
  const values = readChangeValues(
    {
      oldValue: "20%, kéo dài 1 giây",
      newValue: "30%",
      translation: { oldValue: "20% for 1 second" },
    },
    undefined,
    "Slow",
    "en-US",
  )
  assert.deepEqual(values, { view: "pair", before: "20% for 1 second", after: "30%" })

  const read = readChangeValues(
    { oldValue: "3% máu tối đa", newValue: "2.5% máu tối đa", translation: { oldValue: "not used" } },
    { skillKey: "skill-1-1", kind: "ACTIVE" },
    "Damage",
    "en-US",
  )
  assert.equal(read.view === "pair" && read.before, "3% Max HP")
})

test("the static pages and the picture of a link say a line in the reader's words", () => {
  const [group] = heroNoteGroups({ changes: [line] }, [], "en-US")
  assert.deepEqual(group?.lines, [
    { label: "Normal attack", said: "The third hit can pierce its target.", kind: "REWORK" },
  ])
})

test("a line about an ability is put under it by its recorded name", () => {
  const skills = [{ skillKey: "skill-2-1", kind: "ACTIVE", name: "Blade", displayOrder: 2 }]
  const [group] = heroNoteGroups(
    { changes: [{ ...line, mechanicKey: "Chiêu 2", translation: { mechanicKey: "Ability 2", description: "x" } }] },
    skills,
    "en-US",
  )
  assert.equal(group?.title, "Ability 2: Blade")
  assert.equal(group?.lines[0]?.label, null)
})
