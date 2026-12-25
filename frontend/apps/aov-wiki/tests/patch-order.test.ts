import assert from "node:assert/strict"
import test from "node:test"
import type { HeroPosition, HeroRole } from "../src/lib/hero-classifications.ts"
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
    { name: "Krixi", kind: "BUFF", roles: ["MAGE"], positions: ["MID"] },
    { name: "Yorn", kind: "BUFF", roles: ["MARKSMAN"], positions: ["DRAGON"] },
    { name: "Toro", kind: "NERF", roles: ["SUPPORT", "TANK"], positions: ["SUPPORT"] },
    { name: "Aleister", kind: "BUFF", roles: ["MAGE"], positions: ["MID"] },
    { name: "Unknown", kind: "BUFF" },
    { name: "Airi", kind: "BUFF", roles: ["ASSASSIN", "WARRIOR"], positions: ["TOP"] },
  ] as const
  assert.deepEqual(names(inPatchOrder(heroes, (hero) => ({ kind: hero.kind, group: roleStanding(leadRole(hero)) }))), [
    "Airi",
    "Krixi",
    "Aleister",
    "Yorn",
    "Unknown",
    "Toro",
  ])
})

test("the lanes a hero of two roles is played in say which of them leads", () => {
  const lead = (roles: HeroRole[], positions: HeroPosition[]) => leadRole({ roles, positions })
  assert.equal(lead(["ASSASSIN", "WARRIOR"], ["JUNGLE"]), "ASSASSIN")
  assert.equal(lead(["ASSASSIN", "WARRIOR"], ["JUNGLE", "TOP"]), "WARRIOR")
  assert.equal(lead(["ASSASSIN", "MAGE"], ["MID"]), "MAGE")
  assert.equal(lead(["MAGE", "SUPPORT"], ["SUPPORT"]), "SUPPORT")
  assert.equal(lead(["MAGE", "SUPPORT"], ["MID", "SUPPORT"]), "MAGE")
  assert.equal(lead(["SUPPORT", "TANK"], ["SUPPORT"]), "TANK")
  assert.equal(lead(["TANK", "WARRIOR"], ["TOP"]), "WARRIOR")
  assert.equal(lead(["TANK", "WARRIOR"], ["SUPPORT"]), "TANK")
})

test("a hero its lanes speak wrongly for stands under the role known for it, as long as it holds that role", () => {
  const roxie = { code: "roxie", positions: ["TOP", "SUPPORT"] } as const
  assert.equal(leadRole({ ...roxie, roles: ["TANK", "WARRIOR"] }), "TANK")
  assert.equal(leadRole({ ...roxie, roles: ["WARRIOR"] }), "WARRIOR")
  assert.equal(leadRole({ ...roxie, roles: ["MAGE", "WARRIOR"] }), "WARRIOR")
})

test("a hero of two roles without lanes stands under the first of them in the library's order", () => {
  assert.equal(leadRole({ roles: ["SUPPORT", "TANK"] }), "TANK")
  assert.equal(leadRole({ roles: ["MARKSMAN", "MAGE"], positions: [] }), "MAGE")
  assert.equal(leadRole({ roles: [] }), undefined)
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
