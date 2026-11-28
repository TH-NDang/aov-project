import assert from "node:assert/strict"
import { test } from "node:test"
import { sectionTagKind } from "../src/lib/section-tag-kind.ts"

test("something new in the version is what the tag says, whatever else changed", () => {
  assert.equal(sectionTagKind(["BUFF", "RELEASE", "NERF"]), "ADDED")
  assert.equal(sectionTagKind(["ADDED"]), "ADDED")
})

test("a version that made one kind of change is tagged with that kind", () => {
  assert.equal(sectionTagKind(["NERF", "NERF"]), "NERF")
  assert.equal(sectionTagKind(["FIX"]), "FIX")
})

test("buffs and nerfs together read as a balance", () => {
  assert.equal(sectionTagKind(["REWORK", "BUFF", "BUFF", "NERF", "FIX"]), "BALANCE")
})

test("mixed changes without buffs, nerfs or reworks read as an update", () => {
  assert.equal(sectionTagKind(["FIX", "UPDATED"]), "UPDATED")
  assert.equal(sectionTagKind([]), "UPDATED")
})
