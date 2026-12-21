import assert from "node:assert/strict"
import { test } from "node:test"
import { formHolders, rankedHeroes } from "../src/lib/hero-list-order.ts"

const heroes = [
  { code: "zata", name: "Zata" },
  { code: "aleister", name: "Aleister" },
  { code: "diaochan", name: "Điêu Thuyền" },
  { code: "bonnie", name: "Bonnie" },
  { code: "yena", name: "Yena" },
]
const skins = new Map([
  ["zata", 4],
  ["diaochan", 9],
  ["bonnie", 4],
])
const count = (hero: { code: string }) => skins.get(hero.code) ?? 0
const codes = (list: readonly { code: string }[]) => list.map((hero) => hero.code)

test("the heroes with most skins come first, the same count by the name the reader sees", () => {
  const { ranked } = rankedHeroes(heroes, count, "vi-VN")
  assert.deepEqual(codes(ranked), ["diaochan", "bonnie", "zata"])
})

test("the heroes with no skin stay in the list, by name, after the others", () => {
  const { none } = rankedHeroes(heroes, count, "vi-VN")
  assert.deepEqual(codes(none), ["aleister", "yena"])
})

test("every hero is kept once", () => {
  const { ranked, none } = rankedHeroes(heroes, count, "vi-VN")
  assert.deepEqual([...codes(ranked), ...codes(none)].sort(), codes(heroes).sort())
})

test("a form's skins belong to the hero that holds the form, under its old codes too", () => {
  const holders = formHolders([
    { code: "airi" },
    {
      code: "flowborn",
      forms: [{ code: "flowborn-marksman", formerCodes: ["flowborn-ad"] }, { code: "flowborn-mage" }],
    },
  ])
  assert.equal(holders.get("flowborn-mage"), "flowborn")
  assert.equal(holders.get("flowborn-marksman"), "flowborn")
  assert.equal(holders.get("flowborn-ad"), "flowborn")
  assert.equal(holders.get("airi"), undefined)
})
