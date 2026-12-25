import assert from "node:assert/strict"
import { test } from "node:test"
import { modeDurationText, modeMetaFacts, modeMissingParts, namedGroups, ruleBlocks } from "../src/lib/game-mode.ts"

test("a mode's length reads as a range, one number when both ends match, and nothing when unrecorded", () => {
  assert.equal(modeDurationText({ minMinutes: 20, maxMinutes: 30 }), "20–30 phút")
  assert.equal(modeDurationText({ minMinutes: 15, maxMinutes: 15 }), "15 phút")
  assert.equal(modeDurationText({ maxMinutes: 12 }, "en"), "12 min")
  assert.equal(modeDurationText(null), null)
})

test("the banner line holds the length and the players as separate facts", () => {
  assert.deepEqual(modeMetaFacts({ duration: { minMinutes: 20, maxMinutes: 30 }, playersLabel: "8 người" }, "vi-VN"), [
    { key: "duration", value: "20–30 phút" },
    { key: "players", value: "8 người" },
  ])
  assert.deepEqual(modeMetaFacts({ playersLabel: "5v5" }, "vi-VN"), [{ key: "players", value: "5v5" }])
})

test("rule bodies split into paragraphs and lists, and rules keep their groups in order", () => {
  assert.deepEqual(ruleBlocks("Hai loại vòng:\n- Đối kháng\n- Quái\n\nHết."), [
    { kind: "text", text: "Hai loại vòng:" },
    { kind: "list", items: ["Đối kháng", "Quái"] },
    { kind: "text", text: "Hết." },
  ])
  const rules = [
    { group: "A", title: "1" },
    { group: null, title: "2" },
    { group: "A", title: "3" },
  ]
  assert.deepEqual(
    namedGroups(rules, (rule) => rule.group).map(({ name, entries }) => [name, entries.map((rule) => rule.title)]),
    [
      ["A", ["1", "3"]],
      ["", ["2"]],
    ],
  )
})

test("a badge belongs to the group its entry names, and one without a name stays apart", () => {
  const badges = [
    { name: "Lửa", section: "Phù hiệu" },
    { name: "Găng", section: null },
    { name: "Băng", section: "Phù hiệu" },
  ]
  assert.deepEqual(
    namedGroups(badges, (badge) => badge.section).map(({ name, entries }) => [name, entries.length]),
    [
      ["Phù hiệu", 2],
      ["", 1],
    ],
  )
})

test("a guide stands in for the rules the note would name as missing", () => {
  const content = { playersLabel: "8 người", summary: "Tóm tắt", rules: [] }
  assert.deepEqual(modeMissingParts(content, { art: false, hasGuide: false }), ["duration", "art", "rules"])
  assert.deepEqual(modeMissingParts(content, { art: true, hasGuide: true }), ["duration"])
})
