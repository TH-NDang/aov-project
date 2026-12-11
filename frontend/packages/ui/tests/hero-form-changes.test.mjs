import assert from "node:assert/strict"
import { test } from "node:test"
import { changeKindLabel, changeKindRank, changeKindTone } from "../src/lib/change-kinds.ts"
import { formLaunchKind, groupHeroChanges, groupKinds, groupRows } from "../src/lib/hero-form-changes.ts"

const holder = { holderId: "flowborn", holderCode: "flowborn" }
const marksman = { heroId: "flowborn-ad", heroCode: "flowborn-ad", formKey: "ad", ...holder }
const mage = { heroId: "flowborn-mid", heroCode: "flowborn-mid", formKey: "mid", ...holder }

test("a hero's forms gather under the hero, in the order the patch first names it", () => {
  const groups = groupHeroChanges([
    { heroId: "laville", heroCode: "laville" },
    marksman,
    { heroId: "arduin", heroCode: "arduin" },
    mage,
  ])
  assert.deepEqual(
    groups.map((group) => [group.heroId, group.hasForms, groupRows(group).map((row) => row.heroId)]),
    [
      ["laville", false, ["laville"]],
      ["flowborn", true, ["flowborn-ad", "flowborn-mid"]],
      ["arduin", false, ["arduin"]],
    ],
  )
})

test("the holder's own change set becomes the shared part of its group", () => {
  const [group] = groupHeroChanges([marksman, { heroId: "flowborn", heroCode: "flowborn" }])
  assert.equal(group.own?.heroId, "flowborn")
  assert.equal(group.heroCode, "flowborn")
  assert.deepEqual(
    groupRows(group).map((row) => row.heroId),
    ["flowborn", "flowborn-ad"],
  )
})

test("a form whose row does not name its holder is gathered through the lookup", () => {
  const groups = groupHeroChanges([{ heroId: "flowborn-mid", heroCode: "flowborn-mid" }], (id) =>
    id === "flowborn-mid" ? { id: "flowborn", code: "flowborn" } : undefined,
  )
  assert.deepEqual(
    groups.map((group) => [group.heroId, group.heroCode, group.forms.length]),
    [["flowborn", "flowborn", 1]],
  )
})

test("a row without a hero is left out", () => {
  assert.deepEqual(groupHeroChanges([{ heroCode: "nobody" }]), [])
})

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

test("a hero's kinds are said once each, in reading order", () => {
  assert.deepEqual(groupKinds(["NERF", "BUFF", "NERF", null]), ["BUFF", "NERF", "UPDATED"])
})

test("a new form reads as new, right after a hero's release", () => {
  assert.equal(changeKindTone("NEW_FORM"), "new")
  assert.equal(changeKindRank("NEW_FORM"), changeKindRank("RELEASE") + 1)
  assert.equal(changeKindLabel("NEW_FORM", "vi-VN"), "Dạng mới")
  assert.equal(changeKindLabel("NEW_FORM", "en"), "New form")
})
