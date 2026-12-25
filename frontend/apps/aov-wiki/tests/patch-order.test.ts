import assert from "node:assert/strict"
import test from "node:test"
import { groupStanding, inPatchOrder, inRuns, leadRole, roleStanding } from "../src/lib/patch-order.ts"

const names = (entries: readonly { name: string }[]) => entries.map((entry) => entry.name)

test("what came out leads, then what was remade, made stronger, made weaker and balanced; what left comes last", () => {
  const kinds = ["REMOVED", "BALANCE", null, "NERF", "ADJUSTMENT", "BUFF", "REWORK", "ADDED", "NEW_FORM", "RELEASE"]
  assert.deepEqual(
    inPatchOrder(kinds, (kind) => ({ kind })),
    ["RELEASE", "NEW_FORM", "ADDED", "REWORK", "BUFF", "NERF", "ADJUSTMENT", "BALANCE", null, "REMOVED"],
  )
})

test("heroes of one kind stand by role, and those of one role as they were recorded", () => {
  const heroes = [
    { name: "Krixi", kind: "BUFF", roles: ["MAGE"] },
    { name: "Yorn", kind: "BUFF", roles: ["MARKSMAN"] },
    { name: "Toro", kind: "NERF", roles: ["SUPPORT", "TANK"] },
    { name: "Aleister", kind: "BUFF", roles: ["MAGE"] },
    { name: "Unknown", kind: "BUFF", roles: undefined },
    { name: "Airi", kind: "BUFF", roles: ["ASSASSIN", "WARRIOR"] },
  ] as const
  assert.deepEqual(names(inPatchOrder(heroes, ({ kind, roles }) => ({ kind, group: roleStanding(leadRole(roles)) }))), [
    "Airi",
    "Krixi",
    "Aleister",
    "Yorn",
    "Unknown",
    "Toro",
  ])
})

test("a hero of two roles stands under the first of them in the library's order", () => {
  assert.equal(leadRole(["SUPPORT", "TANK"]), "TANK")
  assert.equal(leadRole(["MARKSMAN", "MAGE"]), "MAGE")
  assert.equal(leadRole([]), undefined)
  assert.equal(leadRole(undefined), undefined)
})

test("items of one kind stand by shop group, then from the highest tier down, then by their row in the shop", () => {
  const order = ["cong", "phep", "thu"]
  const items = [
    { name: "Dagger", kind: "BALANCE", category: "cong", tier: 1, row: 2 },
    { name: "Cloak", kind: "BALANCE", category: "thu", tier: 3, row: 1 },
    { name: "Bow", kind: "BALANCE", category: "cong", tier: 3, row: 5 },
    { name: "Charm", kind: "REMOVED", category: "cong", tier: 3, row: 1 },
    { name: "Axe", kind: "BALANCE", category: "cong", tier: 3, row: 2 },
    { name: "Token", kind: "BALANCE", category: null, tier: 3, row: null },
    { name: "Staff", kind: "ADDED", category: "phep", tier: 2, row: 1 },
    { name: "Shard", kind: "BALANCE", category: "cong", tier: null, row: null },
  ]
  assert.deepEqual(
    names(
      inPatchOrder(items, ({ kind, category, tier, row }) => ({
        kind,
        group: groupStanding(category, order),
        tier,
        place: row,
      })),
    ),
    ["Staff", "Axe", "Bow", "Dagger", "Shard", "Cloak", "Token", "Charm"],
  )
})

test("ordered entries part into runs without losing their order", () => {
  const icons = [
    { name: "Axe", tier: 3 },
    { name: "Bow", tier: 3 },
    { name: "Dagger", tier: 1 },
  ]
  assert.deepEqual(
    inRuns(icons, ({ tier }) => tier).map(({ part, entries }) => [part, names(entries)]),
    [
      [3, ["Axe", "Bow"]],
      [1, ["Dagger"]],
    ],
  )
})
