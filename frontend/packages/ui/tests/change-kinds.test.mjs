import assert from "node:assert/strict"
import { test } from "node:test"
import { changeKindLabel, changeKindRank, changeKindTone, countChangeKinds } from "../src/lib/change-kinds.ts"

test("kinds read new first, then remade, stronger, weaker, and unknown kinds last", () => {
  assert.ok(changeKindRank("RELEASE") < changeKindRank("REWORK"))
  assert.ok(changeKindRank("BUFF") < changeKindRank("NERF"))
  assert.equal(changeKindRank("SOMETHING_ELSE"), 99)
})

test("a kind's colour and name fall back to an update", () => {
  assert.equal(changeKindTone("BUFF"), "up")
  assert.equal(changeKindTone("FIX"), "adjust")
  assert.equal(changeKindLabel("NERF", "vi-VN"), "Giảm sức mạnh")
  assert.equal(changeKindLabel("NERF", "en"), "Nerf")
  assert.equal(changeKindLabel("SOMETHING_ELSE", "vi-VN"), "Cập nhật")
})

test("counting a list keeps reading order and skips entries without a kind", () => {
  assert.deepEqual(countChangeKinds(["NERF", "BUFF", null, "BUFF", "REWORK", undefined]), [
    { kind: "REWORK", count: 1 },
    { kind: "BUFF", count: 2 },
    { kind: "NERF", count: 1 },
  ])
})
