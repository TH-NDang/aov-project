import assert from "node:assert/strict"
import { test } from "node:test"
import { alphabetical, heroTraits, traitGroups } from "../src/features/hero/model/hero-trait-list.ts"

const index = [
  {
    code: "DASH",
    heroes: [
      { id: "nakroth", code: "nakroth" },
      { id: "florentino", code: "florentino" },
      { id: "zuka", code: "zuka" },
      { id: "murad", code: "murad" },
    ],
  },
  {
    code: "HARD_CC",
    heroes: [
      { id: "florentino", code: "florentino" },
      { id: "nakroth", code: "nakroth" },
    ],
  },
  { code: "NO_MANA", heroes: [{ id: "florentino", code: "florentino" }] },
]

test("a hero's traits come in the shared order, each with how many heroes share it", () => {
  const traits = heroTraits(
    [
      { code: "NO_MANA", skillKeys: [], detail: "Dùng nội năng thay năng lượng" },
      { code: "HARD_CC", skillKeys: ["skill-1-1"] },
      { code: "DASH", skillKeys: ["skill-1-1", "skill-2-1"], detail: "Lướt hai lần" },
    ],
    index,
  )

  assert.deepEqual(
    traits.map((trait) => [trait.code, trait.group, trait.of]),
    [
      ["DASH", "MOBILITY", 4],
      ["HARD_CC", "CONTROL", 2],
      ["NO_MANA", "TEMPO", 1],
    ],
  )
  assert.equal(traits[0]!.detail, "Lướt hai lần")
  assert.equal(traits[1]!.detail, null)
})

test("a trait the index does not know yet still shows, as the hero's alone", () => {
  const [trait] = heroTraits([{ code: "SHIELD", skillKeys: [] }], undefined)

  assert.equal(trait!.of, 1)
})

test("an unknown trait code is left out", () => {
  assert.deepEqual(heroTraits([{ code: "FLYING", skillKeys: [] }], index), [])
})

test("traits gather by group in the shared order of the groups, empty groups left out", () => {
  const groups = traitGroups(
    heroTraits(
      [
        { code: "POKE", skillKeys: ["skill-1-1"] },
        { code: "TRUE_DAMAGE", skillKeys: ["skill-2-1"] },
        { code: "FAST_ULTIMATE", skillKeys: ["skill-3-1"] },
        { code: "BURST", skillKeys: [] },
      ],
      index,
    ),
  )

  assert.deepEqual(
    groups.map((entry) => [entry.group, entry.traits.map((trait) => trait.code)]),
    [
      ["DAMAGE", ["TRUE_DAMAGE", "BURST"]],
      ["TEMPO", ["FAST_ULTIMATE"]],
      ["PLAYSTYLE", ["POKE"]],
    ],
  )
})

test("the heroes of a trait come in the reader's alphabetical order", () => {
  const names = ["Zuka", "Ác Ma", "Arthur", "Điêu Thuyền", "Dirak", "Elsu", "aleister"]

  assert.deepEqual(
    alphabetical(names, (name) => name, "vi"),
    ["Ác Ma", "aleister", "Arthur", "Dirak", "Điêu Thuyền", "Elsu", "Zuka"],
  )
})
