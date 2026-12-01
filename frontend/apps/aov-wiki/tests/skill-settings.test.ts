import assert from "node:assert/strict"
import { test } from "node:test"
import {
  NO_SKILL_SETTINGS,
  columnRank,
  cooldownReading,
  isSettled,
  rankCount,
  rankKind,
  reducedCooldown,
  settledRank,
  skillSettingsFrom,
} from "../src/lib/skill-settings.ts"

const set = (rank: number | null, ultimateRank: number | null, reduction = 0) => ({ rank, ultimateRank, reduction })

test("a saved setting is read back only where it is one", () => {
  assert.deepEqual(skillSettingsFrom({ rank: 3, ultimateRank: 2, reduction: 40 }), set(3, 2, 40))
  assert.deepEqual(skillSettingsFrom({ rank: 3, reduction: 40 }), set(3, null, 40))
  assert.deepEqual(skillSettingsFrom({ rank: 0, ultimateRank: 11, reduction: 45 }), NO_SKILL_SETTINGS)
  assert.deepEqual(skillSettingsFrom({ rank: 2.5, reduction: 12 }), NO_SKILL_SETTINGS)
  assert.deepEqual(skillSettingsFrom("rank 3"), NO_SKILL_SETTINGS)
  assert.deepEqual(skillSettingsFrom(null), NO_SKILL_SETTINGS)
  assert.equal(isSettled(NO_SKILL_SETTINGS), false)
  assert.equal(isSettled(set(null, 1)), true)
  assert.equal(isSettled(set(null, null, 5)), true)
})

test("the normal skills and the ultimate read their own rank, and a passive neither", () => {
  assert.equal(rankKind("ACTIVE", 1), "normal")
  assert.equal(rankKind("ACTIVE", 2), "normal")
  assert.equal(rankKind("ACTIVE", 3), "ultimate")
  assert.equal(rankKind("ACTIVE", 4), "ultimate")
  assert.equal(rankKind("PASSIVE", 0), null)
  assert.equal(rankKind("ACTIVE", null), null)
  assert.equal(settledRank(set(6, 2), 6, "normal"), 6)
  assert.equal(settledRank(set(6, 2), 3, "ultimate"), 2)
  assert.equal(settledRank(set(6, 2), 6, null), null)
})

test("a rank above what the skill has reads the skill's last rank", () => {
  assert.equal(settledRank(set(6, null), 3, "normal"), 3)
  assert.equal(settledRank(set(null, 3), 2, "ultimate"), 2)
  assert.equal(settledRank(set(null, null), 6, "normal"), null)
  assert.equal(settledRank(set(4, null), 0, "normal"), null)
})

test("the reduction takes its share off the cooldown, to a tenth of a second", () => {
  assert.equal(reducedCooldown(7, 40), 4.2)
  assert.equal(reducedCooldown(12.5, 40), 7.5)
  assert.equal(reducedCooldown(6.7, 15), 5.7)
  assert.equal(reducedCooldown(10, 0), 10)
})

test("the cooldown reads the chosen rank, or the first and last, after the reduction", () => {
  const ranks = [7, 6.7, 6.4, 6.1, 5.8, 5.5]
  assert.equal(cooldownReading(ranks, null, set(null, null), "normal"), "7s → 5.5s")
  assert.equal(cooldownReading(ranks, null, set(3, null), "normal"), "6.4s")
  assert.equal(cooldownReading(ranks, null, set(6, null, 40), "normal"), "3.3s")
  assert.equal(cooldownReading(ranks, null, set(null, null, 40), "normal"), "4.2s → 3.3s")
  // The ultimate reads its own rank, not the normal skills'.
  assert.equal(cooldownReading([40, 35, 30], null, set(6, null), "ultimate"), "40s → 30s")
  assert.equal(cooldownReading([40, 35, 30], null, set(6, 2, 40), "ultimate"), "21s")
  // A skill without a level table keeps its one cooldown at every rank.
  assert.equal(cooldownReading(null, 9, set(4, null, 20), "normal"), "7.2s")
  assert.equal(cooldownReading(null, null, set(4, null, 20), "normal"), null)
})

test("a column of the level table names its rank", () => {
  assert.equal(columnRank("Lv 3"), 3)
  assert.equal(columnRank("Lv.6"), 6)
  assert.equal(columnRank("Cấp 2"), 2)
  assert.equal(columnRank("Thông số"), null)
  assert.equal(rankCount(["Lv 1", "Lv 2", "Lv 3"]), 3)
  assert.equal(rankCount(["Giá trị"]), 0)
  assert.equal(rankCount(undefined), 0)
})
