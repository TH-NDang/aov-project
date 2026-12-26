import assert from "node:assert/strict"
import { test } from "node:test"
import { patchTitle } from "../src/lib/patch-title.ts"

test("a patch's name leaves out the season the page says beside it", () => {
  assert.equal(patchTitle({ title: "Time Rift (S4 2026)", code: "2026-09-29" }), "Time Rift")
  assert.equal(patchTitle({ title: "Update of S4 2026", code: "2026-10-08" }), "Update of S4 2026")
  assert.equal(patchTitle({ title: "Balance (hotfix)", code: "2026-10-08" }), "Balance (hotfix)")
})

test("a patch without a name of its own keeps something to call it by", () => {
  assert.equal(patchTitle({ title: "(S1 2027)", code: "s1-2027" }), "(S1 2027)")
  assert.equal(patchTitle({ title: null, code: "2026-10-08" }), "2026-10-08")
})
