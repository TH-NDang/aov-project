import assert from "node:assert/strict"
import { test } from "node:test"
import {
  groupedRules,
  modeAvailability,
  modeDurationText,
  modeMetaFacts,
  modeMissingParts,
  ruleBlocks,
} from "../src/lib/game-mode.ts"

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

test("a missing status reads as an unrecorded schedule", () => {
  assert.equal(modeAvailability({ status: null }).tone, "unknown")
  assert.equal(modeAvailability({ status: "LIMITED" }).tone, "open")
  assert.equal(modeAvailability({ status: "LOCKED" }).tone, "closed")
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
    groupedRules(rules).map(({ group, rules }) => [group, rules.map((rule) => rule.title)]),
    [
      ["A", ["1", "3"]],
      ["", ["2"]],
    ],
  )
})

test("a guide stands in for the rules the note would name as missing", () => {
  const content = { playersLabel: "8 người", availability: { status: "ALWAYS_OPEN" }, summary: "Tóm tắt", rules: [] }
  assert.deepEqual(modeMissingParts(content, { art: false, hasGuide: false }), ["duration", "art", "rules"])
  assert.deepEqual(modeMissingParts(content, { art: true, hasGuide: true }), ["duration"])
})
