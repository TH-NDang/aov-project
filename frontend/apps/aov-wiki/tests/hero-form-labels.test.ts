import assert from "node:assert/strict"
import { test } from "node:test"
import { formLabelFromKey, formLabelOf } from "../src/lib/hero-form-labels.ts"

const hero = { name: "Flowborn" }
const marksman = { name: "Flowborn Xạ thủ", formKey: "ad", roles: ["MARKSMAN" as const] }
const mage = { name: "Flowborn Pháp sư", formKey: "mid", roles: ["MAGE" as const] }

test("a form is named by its class beside its hero, whatever name its record kept", () => {
  const old = { ...marksman, name: "Flowborn Ad" }
  assert.deepEqual(formLabelOf(hero, old, [old, mage], "vi-VN"), { label: "Xạ thủ", role: "MARKSMAN", formKey: "ad" })
  assert.deepEqual(formLabelOf(hero, mage, [marksman, mage], "en"), { label: "Mage", role: "MAGE", formKey: "mid" })
})

test("two forms of one class are told apart by their own names", () => {
  const blade = { name: "Flowborn Kiếm", formKey: "blade", roles: ["MARKSMAN" as const] }
  assert.deepEqual(formLabelOf(hero, blade, [marksman, blade], "vi-VN"), { label: "Kiếm", formKey: "blade" })
})

test("a form not yet published is named by the class its key spells", () => {
  assert.deepEqual(formLabelFromKey("tank", [marksman, mage], "vi-VN"), {
    label: "Đỡ đòn",
    role: "TANK",
    formKey: "tank",
  })
  assert.deepEqual(formLabelFromKey("tank", [marksman, mage], "en"), { label: "Tank", role: "TANK", formKey: "tank" })
})

test("a key whose class another form already has, or no class at all, stays the key", () => {
  assert.deepEqual(formLabelFromKey("ad", [marksman], "vi-VN"), { label: "ad", formKey: "ad" })
  assert.deepEqual(formLabelFromKey("storm", [marksman], "vi-VN"), { label: "storm", formKey: "storm" })
})

test("a form carries its own head picture, so lists mark it as the game does", () => {
  const head = {
    assetId: "a",
    semanticType: "HEAD",
    currentVersion: { versionId: "v", url: "https://img/mid-head.png" },
  }
  assert.deepEqual(formLabelOf(hero, { ...mage, head }, [marksman, mage], "vi-VN"), {
    label: "Pháp sư",
    role: "MAGE",
    formKey: "mid",
    image: "https://img/mid-head.png",
  })
})
