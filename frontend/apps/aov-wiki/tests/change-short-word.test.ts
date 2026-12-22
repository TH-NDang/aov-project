import assert from "node:assert/strict"
import { test } from "node:test"
import { changeKindMeaning, changeShortWord, countTags } from "../src/lib/change-short-word.ts"

test("a change is tagged in the reader's language, never in the other one", () => {
  assert.equal(changeShortWord("BUFF", "vi-VN"), "Tăng")
  assert.equal(changeShortWord("NERF", "vi-VN"), "Giảm")
  assert.equal(changeShortWord("BUFF", "en-US"), "Buff")
  assert.equal(changeShortWord("ADJUSTMENT", "en-US"), "Tweak")
})

test("a kind with a short name is tagged with that name, so a list and its cards agree", () => {
  assert.equal(changeShortWord("BALANCE", "vi-VN"), "Cân bằng")
  assert.equal(changeShortWord("ADJUSTMENT", "vi-VN"), "Điều chỉnh")
  assert.equal(changeShortWord("ADDED", "vi-VN"), "Mới")
})

test("a fix and a removal keep their own tags", () => {
  assert.equal(changeShortWord("BUG_FIX", "en-US"), "Fix")
  assert.equal(changeShortWord("REMOVED", "vi-VN"), "Đã gỡ")
})

test("a kind the Wiki does not know reads as an update", () => {
  assert.equal(changeShortWord("SOMETHING", "vi-VN"), "Cập nhật")
  assert.equal(changeKindMeaning("SOMETHING", "en-US"), "Changed in this version.")
})

test("kinds that share a tag are counted together, in the order of the change lists", () => {
  const ranks: Record<string, number> = { ADDED: 0, BALANCE: 1, ADJUSTMENT: 2, FIX: 3, BUG_FIX: 4 }
  const counted = countTags(
    new Map([
      ["BUG_FIX", 2],
      ["BALANCE", 68],
      ["ADDED", 14],
      ["FIX", 1],
      ["ADJUSTMENT", 3],
    ]),
    (kind) => ranks[kind]!,
  )
  assert.deepEqual(counted, [
    { kind: "ADDED", count: 14, kinds: ["ADDED"] },
    { kind: "BALANCE", count: 68, kinds: ["BALANCE"] },
    { kind: "ADJUSTMENT", count: 3, kinds: ["ADJUSTMENT"] },
    { kind: "FIX", count: 3, kinds: ["FIX", "BUG_FIX"] },
  ])
})
