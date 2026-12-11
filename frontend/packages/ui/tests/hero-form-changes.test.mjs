import assert from "node:assert/strict"
import { test } from "node:test"
import { changeKindLabel, changeKindRank, changeKindTone } from "../src/lib/change-kinds.ts"
import { formLaunchKind } from "../src/lib/hero-form-changes.ts"

const days = { "flowborn-ad": "2026-04-08", "flowborn-mid": "2026-04-23" }
const releasedOn = (id) => days[id]
const forms = ["flowborn-ad", "flowborn-mid", "flowborn-tank"]

test("the first form out brings the hero; a later one is a new form", () => {
  assert.equal(formLaunchKind("flowborn-ad", forms, releasedOn), "RELEASE")
  assert.equal(formLaunchKind("flowborn-mid", forms, releasedOn), "NEW_FORM")
})

test("a form with no day yet is new once another form is out", () => {
  assert.equal(formLaunchKind("flowborn-tank", forms, releasedOn), "NEW_FORM")
  assert.equal(
    formLaunchKind("oswin-a", ["oswin-a", "oswin-b"], () => null),
    "RELEASE",
  )
})

test("a new form reads as new, right after a hero's release", () => {
  assert.equal(changeKindTone("NEW_FORM"), "new")
  assert.equal(changeKindRank("NEW_FORM"), changeKindRank("RELEASE") + 1)
  assert.equal(changeKindLabel("NEW_FORM", "vi-VN"), "Dạng mới")
  assert.equal(changeKindLabel("NEW_FORM", "en"), "New form")
})
