import assert from "node:assert/strict"
import { test } from "node:test"
import { PASS_SEASONS, type PassSeasonRow } from "../src/lib/battle-pass-seasons.ts"
import { passRewardIndex } from "../src/lib/pass-rewards.ts"

const row = (number: number, rewards: PassSeasonRow["rewards"], picks: PassSeasonRow["picks"] = []): PassSeasonRow => ({
  number,
  from: "2026-01-01",
  to: "2026-01-31",
  rewards,
  picks,
  wheel: ["wheel-skin-1"],
})

test("a skin a pass level gave is found by its key with the pass and the level", () => {
  const index = passRewardIndex([
    row(70, [
      [1, "a-1"],
      [20, "b-1"],
      [60, "c-1"],
    ]),
  ])
  assert.deepEqual(index.get("b-1"), { pass: 70, level: 20 })
  assert.deepEqual(index.get("c-1"), { pass: 70, level: 60 })
})

test("heroes, skins the Wiki lacks, picks and the wheel give no level", () => {
  const index = passRewardIndex([
    row(
      2,
      [
        [1, "hero:richter"],
        [60, "payna|Cảnh vệ rừng"],
      ],
      [[20, ["picked-1"]]],
    ),
  ])
  assert.equal(index.size, 0)
})

test("a skin two passes gave keeps the first pass", () => {
  const index = passRewardIndex([row(9, [[40, "again-1"]]), row(3, [[1, "again-1"]])])
  assert.deepEqual(index.get("again-1"), { pass: 3, level: 1 })
})

test("every pass of the season lists gives its reward skins a level", () => {
  const index = passRewardIndex(PASS_SEASONS)
  assert.deepEqual(index.get("astrid-nu-hoang-bat-bai-1"), { pass: 95, level: 60 })
  assert.deepEqual(index.get("tel-annas-thanh-nu-mat-hoi-1"), { pass: 1, level: 1 })
})
